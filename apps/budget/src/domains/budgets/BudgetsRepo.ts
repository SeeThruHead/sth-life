import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import type { SqlError } from "effect/sql"
import { BudgetId, UserId } from "../../kernel/Ids.ts"

export class BudgetsRepoError extends Schema.TaggedError<BudgetsRepoError, { readonly brand: unique symbol }>()(
  "BudgetsRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new BudgetsRepoError({ cause }))

const IdRow = Schema.Struct({ id: BudgetId })

const OwnerRow = Schema.Struct({ user_id: UserId })

const OpenRow = Schema.Struct({ budget_id: BudgetId })

export class BudgetsRepo extends Context.Service<
  BudgetsRepo,
  {
    live(userId: UserId): Effect.Effect<ReadonlyArray<BudgetId>, BudgetsRepoError>
    recorded(userId: UserId): Effect.Effect<boolean, BudgetsRepoError>
    insert(userId: UserId, budgetId: BudgetId, at: string): Effect.Effect<void, BudgetsRepoError>
    remove(userId: UserId, budgetId: BudgetId, at: string): Effect.Effect<void, BudgetsRepoError>
    opened(userId: UserId): Effect.Effect<Option.Option<BudgetId>, BudgetsRepoError>
    open(userId: UserId, budgetId: BudgetId): Effect.Effect<void, BudgetsRepoError>
    ownerOf(budgetId: BudgetId): Effect.Effect<Option.Option<UserId>, BudgetsRepoError>
    readonly everyOpen: Effect.Effect<ReadonlyMap<UserId, BudgetId>, BudgetsRepoError>
  }
>()("budget/domains/budgets/BudgetsRepo") {
  static readonly layer: Layer.Layer<BudgetsRepo, never, SqlClient.SqlClient> = Layer.effect(
    BudgetsRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const liveRows = SqlSchema.findAll({
        Request: UserId,
        Result: IdRow,
        execute: (userId) =>
          sql`SELECT id FROM budgets_list WHERE user_id = ${userId} AND deleted_at IS NULL ORDER BY created_at, rowid`
      })

      const anyRow = SqlSchema.findAll({
        Request: UserId,
        Result: IdRow,
        execute: (userId) => sql`SELECT id FROM budgets_list WHERE user_id = ${userId} LIMIT 1`
      })

      const openRow = SqlSchema.findOneOption({
        Request: UserId,
        Result: OpenRow,
        execute: (userId) => sql`SELECT budget_id FROM budgets_open WHERE user_id = ${userId}`
      })

      const ownerRow = SqlSchema.findOneOption({
        Request: BudgetId,
        Result: OwnerRow,
        execute: (budgetId) => sql`SELECT user_id FROM budgets_list WHERE id = ${budgetId} AND deleted_at IS NULL`
      })

      const live = Effect.fn("BudgetsRepo.live")(function* (userId: UserId) {
        return (yield* liveRows(userId)).map((row) => row.id)
      }, repoError)

      const recorded = Effect.fn("BudgetsRepo.recorded")(function* (userId: UserId) {
        return (yield* anyRow(userId)).length > 0
      }, repoError)

      const insert = Effect.fn("BudgetsRepo.insert")(function* (userId: UserId, budgetId: BudgetId, at: string) {
        yield* sql`INSERT INTO budgets_list (id, user_id, created_at) VALUES (${budgetId}, ${userId}, ${at})`
      }, repoError)

      const remove = Effect.fn("BudgetsRepo.remove")(function* (userId: UserId, budgetId: BudgetId, at: string) {
        yield* sql`UPDATE budgets_list SET deleted_at = ${at} WHERE id = ${budgetId} AND user_id = ${userId}`
      }, repoError)

      const opened = Effect.fn("BudgetsRepo.opened")(function* (userId: UserId) {
        const open = yield* openRow(userId)

        return Option.map(open, (row) => row.budget_id)
      }, repoError)

      const open = Effect.fn("BudgetsRepo.open")(function* (userId: UserId, budgetId: BudgetId) {
        yield* sql`
          INSERT INTO budgets_open (user_id, budget_id) VALUES (${userId}, ${budgetId})
          ON CONFLICT (user_id) DO UPDATE SET budget_id = excluded.budget_id
        `
      }, repoError)

      const ownerOf = Effect.fn("BudgetsRepo.ownerOf")(function* (budgetId: BudgetId) {
        const owner = yield* ownerRow(budgetId)

        return Option.map(owner, (row) => row.user_id)
      }, repoError)

      const openRows = SqlSchema.findAll({
        Request: Schema.Void,
        Result: Schema.Struct({ user_id: UserId, budget_id: BudgetId }),
        execute: () => sql`SELECT user_id, budget_id FROM budgets_open`
      })

      const everyOpen = openRows(undefined).pipe(
        Effect.map((rows) => new Map(rows.map((row) => [row.user_id, row.budget_id] as const))),
        repoError,
        Effect.withSpan("BudgetsRepo.everyOpen")
      )

      return BudgetsRepo.of({ live, recorded, insert, remove, opened, open, ownerOf, everyOpen })
    })
  )
}
