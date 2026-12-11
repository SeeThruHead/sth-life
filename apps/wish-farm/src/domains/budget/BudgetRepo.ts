import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import type { SqlError } from "effect/sql"
import { UserId } from "../../kernel/Ids.ts"

export class BudgetRepoError extends Schema.TaggedError<BudgetRepoError, { readonly brand: unique symbol }>()(
  "BudgetRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new BudgetRepoError({ cause }))

export const StoredConnection = Schema.Struct({
  source: Schema.Literal("ynab"),
  planId: Schema.String,
  planName: Schema.String,
  sealedToken: Schema.String,
  connectedAt: Schema.String,
  keepInStep: Schema.Boolean,
  lastSync: Schema.NullOr(Schema.String)
})

export type StoredConnection = typeof StoredConnection.Type

const Row = Schema.Struct({
  source: Schema.Literal("ynab"),
  plan_id: Schema.String,
  plan_name: Schema.String,
  sealed_token: Schema.String,
  connected_at: Schema.String,
  keep_in_step: Schema.Int,
  last_sync: Schema.NullOr(Schema.String)
})

export type SyncSettings = { readonly keepInStep: boolean }

export const Funding = Schema.Struct({
  commandId: Schema.String,
  userId: UserId,
  wishId: Schema.String,
  wishName: Schema.String,
  categoryId: Schema.String,
  fromCategoryId: Schema.String,
  amount: Schema.Int,
  month: Schema.String
})

export type Funding = typeof Funding.Type

export const Settlement = Schema.Struct({
  to: Schema.Literals(["treat", "saving"]),
  wishName: Schema.String,
  categoryId: Schema.String,
  month: Schema.String
})

export type Settlement = typeof Settlement.Type

export const Hold = Schema.Struct({
  holdId: Schema.String,
  userId: UserId,
  wishName: Schema.String,
  fromCategoryId: Schema.String,
  holdCategoryId: Schema.String,
  amount: Schema.Int,
  month: Schema.String,
  settlement: Schema.NullOr(Settlement)
})

export type Hold = typeof Hold.Type

const HoldRow = Schema.Struct({
  hold_id: Schema.String,
  user_id: UserId,
  wish_name: Schema.String,
  from_category_id: Schema.String,
  hold_category_id: Schema.String,
  amount: Schema.Int,
  month: Schema.String,
  settlement: Schema.NullOr(Schema.fromJsonString(Settlement))
})

const FundingRow = Schema.Struct({
  command_id: Schema.String,
  user_id: UserId,
  wish_id: Schema.String,
  wish_name: Schema.String,
  category_id: Schema.String,
  from_category_id: Schema.String,
  amount: Schema.Int,
  month: Schema.String
})

export class BudgetRepo extends Context.Service<
  BudgetRepo,
  {
    connection(userId: UserId): Effect.Effect<Option.Option<StoredConnection>, BudgetRepoError>
    connect(
      userId: UserId,
      connection: Omit<StoredConnection, "keepInStep" | "lastSync">
    ): Effect.Effect<void, BudgetRepoError>
    setSync(userId: UserId, settings: SyncSettings): Effect.Effect<void, BudgetRepoError>
    recordSync(userId: UserId, outcome: string): Effect.Effect<void, BudgetRepoError>
    disconnect(userId: UserId): Effect.Effect<void, BudgetRepoError>
    readonly connectedUsers: Effect.Effect<ReadonlyArray<UserId>, BudgetRepoError>
    readonly tokenHolders: Effect.Effect<ReadonlyArray<UserId>, BudgetRepoError>
    clearToken(userId: UserId): Effect.Effect<void, BudgetRepoError>
    funding(commandId: string): Effect.Effect<Option.Option<Funding>, BudgetRepoError>
    recordFunding(funding: Funding): Effect.Effect<void, BudgetRepoError>
    hold(holdId: string): Effect.Effect<Option.Option<Hold>, BudgetRepoError>
    recordHold(hold: Hold): Effect.Effect<void, BudgetRepoError>
    settleHold(holdId: string, settlement: Settlement): Effect.Effect<void, BudgetRepoError>
  }
>()("wish-farm/domains/budget/BudgetRepo") {
  static readonly layer: Layer.Layer<BudgetRepo, never, SqlClient.SqlClient> = Layer.effect(
    BudgetRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const find = SqlSchema.findOneOption({
        Request: UserId,
        Result: Row,
        execute: (userId) => sql`SELECT * FROM budget_connections WHERE user_id = ${userId}`
      })

      const connection = Effect.fn("BudgetRepo.connection")(function* (userId: UserId) {
        const row = yield* find(userId).pipe(repoError)

        return Option.map(row, (found) => ({
          source: found.source,
          planId: found.plan_id,
          planName: found.plan_name,
          sealedToken: found.sealed_token,
          connectedAt: found.connected_at,
          keepInStep: found.keep_in_step === 1,
          lastSync: found.last_sync
        }))
      })

      const connect = Effect.fn("BudgetRepo.connect")(function* (
        userId: UserId,
        stored: Omit<StoredConnection, "keepInStep" | "lastSync">
      ) {
        yield* sql`
          INSERT INTO budget_connections (user_id, source, plan_id, plan_name, sealed_token, connected_at)
          VALUES (${userId}, ${stored.source}, ${stored.planId}, ${stored.planName}, ${stored.sealedToken}, ${stored.connectedAt})
          ON CONFLICT (user_id) DO UPDATE SET
            source = excluded.source,
            plan_id = excluded.plan_id,
            plan_name = excluded.plan_name,
            sealed_token = excluded.sealed_token,
            connected_at = excluded.connected_at
        `.pipe(repoError)
      })

      const setSync = Effect.fn("BudgetRepo.setSync")(function* (userId: UserId, settings: SyncSettings) {
        yield* sql`
          UPDATE budget_connections
          SET keep_in_step = ${settings.keepInStep ? 1 : 0}
          WHERE user_id = ${userId}
        `.pipe(repoError)
      })

      const recordSync = Effect.fn("BudgetRepo.recordSync")(function* (userId: UserId, outcome: string) {
        yield* sql`UPDATE budget_connections SET last_sync = ${outcome} WHERE user_id = ${userId}`.pipe(repoError)
      })

      const disconnect = Effect.fn("BudgetRepo.disconnect")(function* (userId: UserId) {
        yield* sql`DELETE FROM budget_connections WHERE user_id = ${userId}`.pipe(repoError)
      })

      const listUsers = SqlSchema.findAll({
        Request: Schema.Void,
        Result: Schema.Struct({ user_id: UserId }),
        execute: () => sql`SELECT user_id FROM budget_connections ORDER BY connected_at`
      })

      const connectedUsers = listUsers(undefined).pipe(
        Effect.map((rows) => rows.map((row) => row.user_id)),
        repoError,
        Effect.withSpan("BudgetRepo.connectedUsers")
      )

      const holding = SqlSchema.findAll({
        Request: Schema.Void,
        Result: Schema.Struct({ user_id: UserId }),
        execute: () => sql`SELECT user_id FROM budget_connections WHERE sealed_token <> '' ORDER BY connected_at`
      })

      const tokenHolders = holding(undefined).pipe(
        Effect.map((rows) => rows.map((row) => row.user_id)),
        repoError,
        Effect.withSpan("BudgetRepo.tokenHolders")
      )

      const clearToken = Effect.fn("BudgetRepo.clearToken")(function* (userId: UserId) {
        yield* sql`UPDATE budget_connections SET sealed_token = '', plan_id = '' WHERE user_id = ${userId}`.pipe(
          repoError
        )
      })

      const findFunding = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: FundingRow,
        execute: (commandId) => sql`SELECT * FROM budget_fundings WHERE command_id = ${commandId}`
      })

      const funding = Effect.fn("BudgetRepo.funding")(function* (commandId: string) {
        const row = yield* findFunding(commandId).pipe(repoError)

        return Option.map(row, (found) => ({
          commandId: found.command_id,
          userId: found.user_id,
          wishId: found.wish_id,
          wishName: found.wish_name,
          categoryId: found.category_id,
          fromCategoryId: found.from_category_id,
          amount: found.amount,
          month: found.month
        }))
      })

      const recordFunding = Effect.fn("BudgetRepo.recordFunding")(function* (entry: Funding) {
        yield* sql`
          INSERT INTO budget_fundings
            (command_id, user_id, wish_id, wish_name, category_id, from_category_id, amount, month)
          VALUES (${entry.commandId}, ${entry.userId}, ${entry.wishId}, ${entry.wishName}, ${entry.categoryId},
            ${entry.fromCategoryId}, ${entry.amount}, ${entry.month})
          ON CONFLICT (command_id) DO NOTHING
        `.pipe(repoError)
      })

      const findHold = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: HoldRow,
        execute: (holdId) => sql`SELECT * FROM budget_holds WHERE hold_id = ${holdId}`
      })

      const hold = Effect.fn("BudgetRepo.hold")(function* (holdId: string) {
        const row = yield* findHold(holdId).pipe(repoError)

        return Option.map(row, (found) => ({
          holdId: found.hold_id,
          userId: found.user_id,
          wishName: found.wish_name,
          fromCategoryId: found.from_category_id,
          holdCategoryId: found.hold_category_id,
          amount: found.amount,
          month: found.month,
          settlement: found.settlement
        }))
      })

      const recordHold = Effect.fn("BudgetRepo.recordHold")(function* (entry: Hold) {
        yield* sql`
          INSERT INTO budget_holds
            (hold_id, user_id, wish_name, from_category_id, hold_category_id, amount, month)
          VALUES (${entry.holdId}, ${entry.userId}, ${entry.wishName}, ${entry.fromCategoryId},
            ${entry.holdCategoryId}, ${entry.amount}, ${entry.month})
          ON CONFLICT (hold_id) DO NOTHING
        `.pipe(repoError)
      })

      const settleHold = Effect.fn("BudgetRepo.settleHold")(function* (holdId: string, settlement: Settlement) {
        const json = yield* Schema.encodeEffect(Schema.fromJsonString(Settlement))(settlement).pipe(Effect.orDie)
        yield* sql`
          UPDATE budget_holds SET settlement = ${json} WHERE hold_id = ${holdId} AND settlement IS NULL
        `.pipe(repoError)
      })

      return BudgetRepo.of({
        hold,
        recordHold,
        settleHold,
        connection,
        connect,
        setSync,
        recordSync,
        disconnect,
        connectedUsers,
        tokenHolders,
        clearToken,
        funding,
        recordFunding
      })
    })
  )
}
