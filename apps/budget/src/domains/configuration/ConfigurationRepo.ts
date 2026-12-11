import { Array, Context, Effect, Layer, Option, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountKind, AccountName } from "./Account.ts"
import type { Account } from "./Account.ts"
import { BudgetName, Currency, Position } from "./Budget.ts"
import { CategoryName, GroupName, Target } from "./Category.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export class ConfigurationRepoError extends Schema.TaggedError<
  ConfigurationRepoError,
  { readonly brand: unique symbol }
>()("ConfigurationRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError((cause: LiveError) => new ConfigurationRepoError({ cause }))

const flag = Schema.Literals([0, 1])

const BudgetRow = Schema.Struct({ name: BudgetName, currency: Currency, first_month: Month, entered_cleared: flag })

const AccountRow = Schema.Struct({
  id: AccountId,
  name: AccountName,
  kind: AccountKind,
  on_budget: flag,
  closed: flag,
  note: Schema.String,
  position: Position
})

const GroupRow = Schema.Struct({ id: CategoryGroupId, name: GroupName, hidden: flag, position: Position })

const CategoryRow = Schema.Struct({
  id: CategoryId,
  group_id: CategoryGroupId,
  name: CategoryName,
  hidden: flag,
  note: Schema.String,
  target: Schema.NullOr(Schema.fromJsonString(Target)),
  snoozed: Schema.NullOr(Month),
  position: Position
})

export type StoredBudget = {
  readonly name: BudgetName
  readonly currency: Currency
  readonly firstMonth: Month
  readonly enteredCleared: boolean
}

export type StoredAccount = Account & { readonly position: Position }

export type StoredGroup = {
  readonly id: CategoryGroupId
  readonly name: GroupName
  readonly hidden: boolean
  readonly position: Position
}

export type StoredCategory = {
  readonly id: CategoryId
  readonly groupId: CategoryGroupId
  readonly name: CategoryName
  readonly hidden: boolean
  readonly note: string
  readonly target: Target | null
  readonly snoozed: Month | null
  readonly position: Position
}

export type Stored = {
  readonly budget: Option.Option<StoredBudget>
  readonly accounts: ReadonlyArray<StoredAccount>
  readonly groups: ReadonlyArray<StoredGroup>
  readonly categories: ReadonlyArray<StoredCategory>
}

export class ConfigurationRepo extends Context.Service<
  ConfigurationRepo,
  {
    stored(userId: UserId): Effect.Effect<Stored, ConfigurationRepoError>
    record(userId: UserId, ...changes: ReadonlyArray<Event>): Effect.Effect<void, ConfigurationRepoError>
  }
>()("budget/domains/configuration/ConfigurationRepo") {
  static readonly layer: Layer.Layer<ConfigurationRepo, never, Stores> = Layer.effect(
    ConfigurationRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const stored = Effect.fn("ConfigurationRepo.stored")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const budgets = yield* read(
            store,
            "SELECT name, currency, first_month, entered_cleared FROM configuration_budget WHERE key = 'budget'",
            {},
            Schema.Array(BudgetRow)
          )

          const accounts = yield* read(
            store,
            "SELECT id, name, kind, on_budget, closed, note, position FROM configuration_accounts ORDER BY position",
            {},
            Schema.Array(AccountRow)
          )

          const groups = yield* read(
            store,
            "SELECT id, name, hidden, position FROM configuration_groups ORDER BY position",
            {},
            Schema.Array(GroupRow)
          )

          const categories = yield* read(
            store,
            "SELECT id, group_id, name, hidden, note, target, snoozed, position FROM configuration_categories WHERE deleted = 0 ORDER BY position",
            {},
            Schema.Array(CategoryRow)
          )

          return {
            budget: Option.map(Array.head(budgets), (row) => ({
              name: row.name,
              currency: row.currency,
              firstMonth: row.first_month,
              enteredCleared: row.entered_cleared === 1
            })),
            accounts: accounts.map((row) => ({
              id: row.id,
              name: row.name,
              kind: row.kind,
              onBudget: row.on_budget === 1,
              closed: row.closed === 1,
              note: row.note,
              position: row.position
            })),
            groups: groups.map((row) => ({
              id: row.id,
              name: row.name,
              hidden: row.hidden === 1,
              position: row.position
            })),
            categories: categories.map((row) => ({
              id: row.id,
              groupId: row.group_id,
              name: row.name,
              hidden: row.hidden === 1,
              note: row.note,
              target: row.target,
              snoozed: row.snoozed,
              position: row.position
            }))
          }
        },
        repoError,
        Effect.provideContext(context)
      )

      const record = Effect.fn("ConfigurationRepo.record")(
        function* (userId: UserId, ...changes: ReadonlyArray<Event>) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, ...changes)
        },
        repoError,
        Effect.provideContext(context)
      )

      return ConfigurationRepo.of({ stored, record })
    })
  )
}
