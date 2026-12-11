import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { personOf } from "@sth-life/framework/Internal.ts"
import type { Person } from "@sth-life/framework/Internal.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { UserId } from "../../kernel/Ids.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { BudgetRepo } from "./BudgetRepo.ts"
import type { Funding, Hold, Settlement, StoredConnection, SyncSettings } from "./BudgetRepo.ts"
import type { Cents } from "../../kernel/Money.ts"
import type { Connection } from "./Connection.ts"
import type { BudgetSnapshot } from "./Snapshot.ts"
import type { Change } from "./Sync.ts"
import { Vault } from "@sth-life/framework/Vault.ts"

export class BudgetUnavailable extends Schema.TaggedError<BudgetUnavailable, { readonly brand: unique symbol }>()(
  "BudgetUnavailable",
  { reason: Schema.String }
) {
  override get message() {
    return `The budget can't be reached: ${this.reason}`
  }
}

export class BudgetSource extends Context.Service<
  BudgetSource,
  {
    readonly kind: "ynab"
    connect(person: Person, token: string): Effect.Effect<{ readonly planName: string }, BudgetUnavailable>
    disconnect(person: Person): Effect.Effect<void, BudgetUnavailable>
    snapshot(person: Person, since: Day | null): Effect.Effect<BudgetSnapshot, BudgetUnavailable>
    apply(person: Person, change: Change): Effect.Effect<void, BudgetUnavailable>
    assign(person: Person, assigning: Assigning): Effect.Effect<void, BudgetUnavailable>
    ensureCategory(person: Person, ensuring: Ensuring): Effect.Effect<string, BudgetUnavailable>
  }
>()("wish-farm/domains/budget/BudgetSource") {}

export type Assigning = {
  readonly commandId: string
  readonly categoryId: string
  readonly month: string
  readonly change: number
}

export type Ensuring = { readonly commandId: string; readonly group: string; readonly name: string }

export type Moving = {
  readonly commandId: string
  readonly from: string
  readonly to: string
  readonly month: string
  readonly amount: Cents
}

const viewOf = (stored: StoredConnection): Connection => ({
  source: stored.source,
  planName: stored.planName,
  connectedAt: stored.connectedAt,
  keepInStep: stored.keepInStep,
  lastSync: stored.lastSync
})

export type Verified = { readonly planName: string }

export class Budget extends Context.Service<
  Budget,
  {
    verify(userId: UserId, token: string): Effect.Effect<Verified, BudgetUnavailable>
    remember(userId: UserId, verified: Verified): Effect.Effect<Connection>
    disconnect(userId: UserId): Effect.Effect<void>
    connection(userId: UserId): Effect.Effect<Option.Option<Connection>>
    snapshot(userId: UserId, since: Day | null): Effect.Effect<Option.Option<BudgetSnapshot>, BudgetUnavailable>
    readonly connectedUsers: Effect.Effect<ReadonlyArray<UserId>>
    readonly tokenHolders: Effect.Effect<ReadonlyArray<UserId>>
    handOver(userId: UserId): Effect.Effect<void, BudgetUnavailable>
    setSync(userId: UserId, settings: SyncSettings): Effect.Effect<void>
    recordSync(userId: UserId, outcome: string): Effect.Effect<void>
    apply(userId: UserId, change: Change): Effect.Effect<void, BudgetUnavailable>
    move(userId: UserId, moving: Moving): Effect.Effect<void, BudgetUnavailable>
    funding(commandId: string): Effect.Effect<Option.Option<Funding>>
    recordFunding(funding: Funding): Effect.Effect<void>
    ensureCategory(userId: UserId, ensuring: Ensuring): Effect.Effect<string, BudgetUnavailable>
    hold(holdId: string): Effect.Effect<Option.Option<Hold>>
    recordHold(hold: Hold): Effect.Effect<void>
    settleHold(holdId: string, settlement: Settlement): Effect.Effect<void>
  }
>()("wish-farm/domains/budget/Budget") {
  static readonly keepInStep = defineTopic(
    "budget.keep-in-step",
    Schema.Struct({ userId: UserId, force: Schema.Boolean })
  )

  static readonly handingOver = defineTopic("budget.hand-over", Schema.Struct({ userId: UserId }))

  static readonly layerNoDeps: Layer.Layer<Budget, never, BudgetRepo | BudgetSource | Vault | ActorResolver> =
    Layer.effect(
      Budget,
      Effect.gen(function* () {
        const repo = yield* BudgetRepo
        const source = yield* BudgetSource
        const vault = yield* Vault
        const resolver = yield* ActorResolver

        const personFor = Effect.fnUntraced(function* (userId: UserId) {
          const found = yield* resolver.subjectOf(userId)

          const subject = yield* Effect.fromOption(found).pipe(
            Effect.mapError(() => new BudgetUnavailable({ reason: "that person isn't known here" }))
          )

          return personOf("wish-farm", subject)
        })

        const verify = Effect.fn("Budget.verify")(function* (userId: UserId, token: string) {
          const person = yield* personFor(userId)
          const connected = yield* source.connect(person, token)

          return { planName: connected.planName }
        })

        const remember = Effect.fn("Budget.remember")(function* (userId: UserId, verified: Verified) {
          const now = yield* DateTime.now
          const connectedAt = DateTime.formatIso(now)
          yield* repo.connect(userId, {
            source: source.kind,
            planId: "",
            planName: verified.planName,
            sealedToken: "",
            connectedAt
          })

          const stored = yield* repo.connection(userId)
          const connection = yield* Effect.orDie(Effect.fromOption(stored))

          return viewOf(connection)
        }, Effect.orDie)

        const disconnect = Effect.fn("Budget.disconnect")(function* (userId: UserId) {
          yield* repo.disconnect(userId).pipe(Effect.orDie)
          yield* personFor(userId).pipe(Effect.flatMap(source.disconnect), Effect.ignore)
        })

        const connection = Effect.fn("Budget.connection")(function* (userId: UserId) {
          const stored = yield* repo.connection(userId)

          return Option.map(stored, viewOf)
        }, Effect.orDie)

        const connected = Effect.fnUntraced(function* (userId: UserId) {
          const stored = yield* repo.connection(userId).pipe(Effect.orDie)

          return Option.isSome(stored)
        })

        const snapshot = Effect.fn("Budget.snapshot")(function* (userId: UserId, since: Day | null) {
          if (!(yield* connected(userId))) return Option.none()

          const person = yield* personFor(userId)
          const latest = yield* source.snapshot(person, since)

          return Option.some(latest)
        })

        const apply = Effect.fn("Budget.apply")(function* (userId: UserId, change: Change) {
          if (!(yield* connected(userId))) return yield* new BudgetUnavailable({ reason: "no budget is connected" })

          const person = yield* personFor(userId)
          yield* source.apply(person, change)
        })

        const move = Effect.fn("Budget.move")(function* (userId: UserId, moving: Moving) {
          if (!(yield* connected(userId))) return yield* new BudgetUnavailable({ reason: "no budget is connected" })
          const person = yield* personFor(userId)
          const milliunits = moving.amount * 10
          yield* source.assign(person, {
            commandId: `${moving.commandId}:from`,
            categoryId: moving.from,
            month: moving.month,
            change: -milliunits
          })
          yield* source.assign(person, {
            commandId: `${moving.commandId}:to`,
            categoryId: moving.to,
            month: moving.month,
            change: milliunits
          })
        })

        const funding = Effect.fn("Budget.funding")(function* (commandId: string) {
          return yield* repo.funding(commandId)
        }, Effect.orDie)

        const recordFunding = Effect.fn("Budget.recordFunding")(function* (entry: Funding) {
          yield* repo.recordFunding(entry)
        }, Effect.orDie)

        const ensureCategory = Effect.fn("Budget.ensureCategory")(function* (userId: UserId, ensuring: Ensuring) {
          if (!(yield* connected(userId))) return yield* new BudgetUnavailable({ reason: "no budget is connected" })

          const person = yield* personFor(userId)

          return yield* source.ensureCategory(person, ensuring)
        })

        const hold = Effect.fn("Budget.hold")(function* (holdId: string) {
          return yield* repo.hold(holdId)
        }, Effect.orDie)

        const recordHold = Effect.fn("Budget.recordHold")(function* (entry: Hold) {
          yield* repo.recordHold(entry)
        }, Effect.orDie)

        const settleHold = Effect.fn("Budget.settleHold")(function* (holdId: string, settlement: Settlement) {
          yield* repo.settleHold(holdId, settlement)
        }, Effect.orDie)

        const handOver = Effect.fn("Budget.handOver")(function* (userId: UserId) {
          const stored = yield* repo.connection(userId).pipe(Effect.orDie)

          if (Option.isNone(stored)) return

          if (stored.value.sealedToken === "") return

          const token = yield* vault
            .open(stored.value.sealedToken)
            .pipe(Effect.mapError((error) => new BudgetUnavailable({ reason: error.message })))

          const person = yield* personFor(userId)
          yield* source.connect(person, token)
          yield* repo.clearToken(userId).pipe(Effect.orDie)
        })

        const setSync = Effect.fn("Budget.setSync")(function* (userId: UserId, settings: SyncSettings) {
          yield* repo.setSync(userId, settings)
        }, Effect.orDie)

        const recordSync = Effect.fn("Budget.recordSync")(function* (userId: UserId, outcome: string) {
          yield* repo.recordSync(userId, outcome)
        }, Effect.orDie)

        const connectedUsers = repo.connectedUsers.pipe(Effect.orDie, Effect.withSpan("Budget.connectedUsers"))

        const tokenHolders = repo.tokenHolders.pipe(Effect.orDie, Effect.withSpan("Budget.tokenHolders"))

        return Budget.of({
          verify,
          remember,
          disconnect,
          connection,
          snapshot,
          connectedUsers,
          tokenHolders,
          handOver,
          setSync,
          recordSync,
          apply,
          move,
          funding,
          recordFunding,
          ensureCategory,
          hold,
          recordHold,
          settleHold
        })
      })
    )
}
