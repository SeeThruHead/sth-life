import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"
import { UserId } from "../../kernel/Ids.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { BudgetRepo } from "./BudgetRepo.ts"
import type { StoredConnection, SyncSettings } from "./BudgetRepo.ts"
import type { Connection } from "./Connection.ts"
import type { BudgetSnapshot } from "./Snapshot.ts"
import type { Change } from "./Sync.ts"
import { Vault } from "./Vault.ts"

export type BudgetPlan = { readonly id: string; readonly name: string; readonly lastModified: string | null }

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
    plans(token: string): Effect.Effect<ReadonlyArray<BudgetPlan>, BudgetUnavailable>
    snapshot(token: string, planId: string, since: Day | null): Effect.Effect<BudgetSnapshot, BudgetUnavailable>
    apply(token: string, planId: string, change: Change): Effect.Effect<void, BudgetUnavailable>
  }
>()("wish-farm/domains/budget/BudgetSource") {}

const viewOf = (stored: StoredConnection): Connection => ({
  source: stored.source,
  planName: stored.planName,
  connectedAt: stored.connectedAt,
  payFrom: stored.payFrom,
  keepInStep: stored.keepInStep,
  lastSync: stored.lastSync
})

const stamp = (plan: BudgetPlan): string => plan.lastModified ?? ""

const latest = (plans: ReadonlyArray<BudgetPlan>): Option.Option<BudgetPlan> =>
  Option.fromNullishOr(
    plans
      .map((plan) => ({ plan, at: stamp(plan) }))
      .toSorted((a, b) => b.at.localeCompare(a.at))
      .map((each) => each.plan)[0]
  )

export type Verified = {
  readonly planId: string
  readonly planName: string
  readonly sealedToken: string
}

export class Budget extends Context.Service<
  Budget,
  {
    verify(token: string): Effect.Effect<Verified, BudgetUnavailable>
    remember(userId: UserId, verified: Verified): Effect.Effect<Connection>
    disconnect(userId: UserId): Effect.Effect<void>
    connection(userId: UserId): Effect.Effect<Option.Option<Connection>>
    snapshot(userId: UserId, since: Day | null): Effect.Effect<Option.Option<BudgetSnapshot>, BudgetUnavailable>
    readonly connectedUsers: Effect.Effect<ReadonlyArray<UserId>>
    setSync(userId: UserId, settings: SyncSettings): Effect.Effect<void>
    recordSync(userId: UserId, outcome: string): Effect.Effect<void>
    apply(userId: UserId, change: Change): Effect.Effect<void, BudgetUnavailable>
  }
>()("wish-farm/domains/budget/Budget") {
  static readonly keepInStep = defineTopic(
    "budget.keep-in-step",
    Schema.Struct({ userId: UserId, force: Schema.Boolean })
  )

  static readonly layerNoDeps: Layer.Layer<Budget, never, BudgetRepo | BudgetSource | Vault> = Layer.effect(
    Budget,
    Effect.gen(function* () {
      const repo = yield* BudgetRepo
      const source = yield* BudgetSource
      const vault = yield* Vault

      const verify = Effect.fn("Budget.verify")(function* (token: string) {
        const plan = yield* Effect.fromOption(latest(yield* source.plans(token))).pipe(
          Effect.mapError(() => new BudgetUnavailable({ reason: "that account has no budgets" }))
        )
        const sealedToken = yield* vault
          .seal(token)
          .pipe(Effect.mapError((error) => new BudgetUnavailable({ reason: error.message })))

        return { planId: plan.id, planName: plan.name, sealedToken }
      })

      const remember = Effect.fn("Budget.remember")(function* (userId: UserId, verified: Verified) {
        const connectedAt = DateTime.formatIso(yield* DateTime.now)
        yield* repo.connect(userId, { source: source.kind, ...verified, connectedAt })

        return viewOf(yield* Effect.orDie(Effect.fromOption(yield* repo.connection(userId))))
      }, Effect.orDie)

      const disconnect = Effect.fn("Budget.disconnect")(function* (userId: UserId) {
        yield* repo.disconnect(userId)
      }, Effect.orDie)

      const connection = Effect.fn("Budget.connection")(function* (userId: UserId) {
        const stored = yield* repo.connection(userId)

        return Option.map(stored, viewOf)
      }, Effect.orDie)

      const opened = Effect.fnUntraced(function* (userId: UserId) {
        const stored = yield* repo.connection(userId).pipe(Effect.orDie)
        if (Option.isNone(stored)) return Option.none()
        const token = yield* vault
          .open(stored.value.sealedToken)
          .pipe(Effect.mapError((error) => new BudgetUnavailable({ reason: error.message })))

        return Option.some({ token, planId: stored.value.planId })
      })

      const snapshot = Effect.fn("Budget.snapshot")(function* (userId: UserId, since: Day | null) {
        const open = yield* opened(userId)
        if (Option.isNone(open)) return Option.none()

        return Option.some(yield* source.snapshot(open.value.token, open.value.planId, since))
      })

      const apply = Effect.fn("Budget.apply")(function* (userId: UserId, change: Change) {
        const open = yield* opened(userId)
        if (Option.isNone(open)) return yield* new BudgetUnavailable({ reason: "no budget is connected" })

        yield* source.apply(open.value.token, open.value.planId, change)
      })

      const setSync = Effect.fn("Budget.setSync")(function* (userId: UserId, settings: SyncSettings) {
        yield* repo.setSync(userId, settings)
      }, Effect.orDie)

      const recordSync = Effect.fn("Budget.recordSync")(function* (userId: UserId, outcome: string) {
        yield* repo.recordSync(userId, outcome)
      }, Effect.orDie)

      const connectedUsers = repo.connectedUsers.pipe(Effect.orDie, Effect.withSpan("Budget.connectedUsers"))

      return Budget.of({
        verify,
        remember,
        disconnect,
        connection,
        snapshot,
        connectedUsers,
        setSync,
        recordSync,
        apply
      })
    })
  )
}
