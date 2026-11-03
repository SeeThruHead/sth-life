import { Array, Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import type { SqlError } from "effect/sql"
import { BudgetId, UserId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { Difference } from "./Plan.ts"
import type { CopyState } from "./Plan.ts"

export class YnabRepoError extends Schema.TaggedError<YnabRepoError, { readonly brand: unique symbol }>()(
  "YnabRepoError",
  { cause: Schema.Defect() }
) {}

const DifferencesJson = Schema.fromJsonString(Schema.Array(Difference))

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new YnabRepoError({ cause }))

const CopyRow = Schema.Struct({
  budget_id: BudgetId,
  start: Month,
  started_at: Schema.String,
  synced_at: Schema.NullOr(Schema.String),
  plan_name: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  audited_month: Schema.NullOr(Month),
  differences: Schema.NullOr(DifferencesJson)
})

const WrittenRow = Schema.Struct({ key: Schema.String, value: Schema.String })

export type Synced = { readonly at: string; readonly planName: string }

export type Audit = { readonly month: Month; readonly differences: ReadonlyArray<Difference> }

const auditOf = (month: Month | null, differences: ReadonlyArray<Difference> | null): Audit | null =>
  Option.getOrNull(
    Option.zipWith(Option.fromNullOr(month), Option.fromNullOr(differences), (audited, found) => ({
      month: audited,
      differences: found
    }))
  )

const chunkSize = 300

export class YnabRepo extends Context.Service<
  YnabRepo,
  {
    copy(userId: UserId): Effect.Effect<Option.Option<CopyState>, YnabRepoError>
    start(userId: UserId, start: Month, at: string, budgetId: BudgetId): Effect.Effect<void, YnabRepoError>
    stop(userId: UserId): Effect.Effect<void, YnabRepoError>
    readonly copying: Effect.Effect<ReadonlyArray<UserId>, YnabRepoError>
    written(userId: UserId): Effect.Effect<ReadonlyMap<string, string>, YnabRepoError>
    synced(userId: UserId, written: ReadonlyMap<string, string>, synced: Synced): Effect.Effect<void, YnabRepoError>
    failed(userId: UserId, reason: string): Effect.Effect<void, YnabRepoError>
    audited(userId: UserId, audit: Audit): Effect.Effect<void, YnabRepoError>
  }
>()("budget/domains/ynab/YnabRepo") {
  static readonly layer: Layer.Layer<YnabRepo, never, SqlClient.SqlClient> = Layer.effect(
    YnabRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findCopy = SqlSchema.findOneOption({
        Request: UserId,
        Result: CopyRow,
        execute: (userId) =>
          sql`SELECT COALESCE(budget_id, user_id) AS budget_id, start, started_at, synced_at, plan_name, error, audited_month, differences FROM ynab_copies WHERE user_id = ${userId}`
      })

      const copy = Effect.fn("YnabRepo.copy")(function* (userId: UserId) {
        const row = yield* findCopy(userId).pipe(repoError)

        return Option.map(row, (found) => ({
          budgetId: found.budget_id,
          start: found.start,
          startedAt: found.started_at,
          syncedAt: found.synced_at,
          planName: found.plan_name,
          error: found.error,
          audit: auditOf(found.audited_month, found.differences)
        }))
      })

      const start = Effect.fn("YnabRepo.start")(function* (
        userId: UserId,
        month: Month,
        at: string,
        budgetId: BudgetId
      ) {
        yield* sql`
          INSERT INTO ynab_copies (user_id, start, started_at, budget_id) VALUES (${userId}, ${month}, ${at}, ${budgetId})
          ON CONFLICT (user_id) DO NOTHING
        `.pipe(repoError)
      })

      const stop = Effect.fn("YnabRepo.stop")(function* (userId: UserId) {
        yield* sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`DELETE FROM ynab_written WHERE user_id = ${userId}`
              yield* sql`DELETE FROM ynab_copies WHERE user_id = ${userId}`
            })
          )
          .pipe(repoError)
      })

      const copyingRows = SqlSchema.findAll({
        Request: Schema.Void,
        Result: Schema.Struct({ user_id: UserId }),
        execute: () => sql`SELECT user_id FROM ynab_copies ORDER BY started_at`
      })

      const copying = copyingRows(undefined).pipe(
        Effect.map((rows) => rows.map((row) => row.user_id)),
        repoError,
        Effect.withSpan("YnabRepo.copying")
      )

      const writtenRows = SqlSchema.findAll({
        Request: UserId,
        Result: WrittenRow,
        execute: (userId) => sql`SELECT key, value FROM ynab_written WHERE user_id = ${userId}`
      })

      const written = Effect.fn("YnabRepo.written")(function* (userId: UserId) {
        const rows = yield* writtenRows(userId).pipe(repoError)

        return new Map(rows.map((row) => [row.key, row.value] as const))
      })

      const synced = Effect.fn("YnabRepo.synced")(function* (
        userId: UserId,
        entries: ReadonlyMap<string, string>,
        outcome: Synced
      ) {
        const rows = [...entries].map(([key, value]) => ({ user_id: userId, key, value }))

        yield* sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`DELETE FROM ynab_written WHERE user_id = ${userId}`
              yield* Effect.forEach(
                Array.chunksOf(rows, chunkSize),
                (chunk) => sql`INSERT INTO ynab_written ${sql.insert(chunk)}`,
                { discard: true }
              )
              yield* sql`
                UPDATE ynab_copies SET synced_at = ${outcome.at}, plan_name = ${outcome.planName}, error = NULL
                WHERE user_id = ${userId}
              `
            })
          )
          .pipe(repoError)
      })

      const failed = Effect.fn("YnabRepo.failed")(function* (userId: UserId, reason: string) {
        yield* sql`UPDATE ynab_copies SET error = ${reason} WHERE user_id = ${userId}`.pipe(repoError)
      })

      const audited = Effect.fn("YnabRepo.audited")(function* (userId: UserId, audit: Audit) {
        const differences = yield* Schema.encodeEffect(DifferencesJson)(audit.differences).pipe(repoError)

        yield* sql`
          UPDATE ynab_copies SET audited_month = ${audit.month}, differences = ${differences} WHERE user_id = ${userId}
        `.pipe(repoError)
      })

      return YnabRepo.of({ copy, start, stop, copying, written, synced, failed, audited })
    })
  )
}
