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
  connectedAt: Schema.String
})
export type StoredConnection = typeof StoredConnection.Type

const Row = Schema.Struct({
  source: Schema.Literal("ynab"),
  plan_id: Schema.String,
  plan_name: Schema.String,
  sealed_token: Schema.String,
  connected_at: Schema.String
})

export class BudgetRepo extends Context.Service<
  BudgetRepo,
  {
    connection(userId: UserId): Effect.Effect<Option.Option<StoredConnection>, BudgetRepoError>
    connect(userId: UserId, connection: StoredConnection): Effect.Effect<void, BudgetRepoError>
    disconnect(userId: UserId): Effect.Effect<void, BudgetRepoError>
    readonly connectedUsers: Effect.Effect<ReadonlyArray<UserId>, BudgetRepoError>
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
          connectedAt: found.connected_at
        }))
      })

      const connect = Effect.fn("BudgetRepo.connect")(function* (userId: UserId, stored: StoredConnection) {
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

      return BudgetRepo.of({ connection, connect, disconnect, connectedUsers })
    })
  )
}
