import { Schema } from "effect"
import { on, reversing, rowsOf } from "@sth-life/framework/Reversal.ts"
import type { Ask, Event } from "@sth-life/framework/Reversal.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { AccountKind, AccountName } from "./Account.ts"
import { BudgetName, Position } from "./Budget.ts"
import { CategoryName, GroupName, Target } from "./Category.ts"
import { events } from "./Events.ts"

const byId =
  <A, I>(schema: Schema.Codec<A, I>) =>
  (ask: Ask, query: string, id: string): ReadonlyArray<A> =>
    rowsOf(schema)(ask, query, { id })

const BudgetRow = Schema.Struct({ name: BudgetName, entered_cleared: Schema.Int })

const budgetRows = (ask: Ask) =>
  byId(BudgetRow)(ask, "SELECT name, entered_cleared FROM configuration_budget WHERE key = $id", "budget")

const AccountRow = Schema.Struct({
  id: AccountId,
  name: AccountName,
  kind: AccountKind,
  on_budget: Schema.Int,
  closed: Schema.Int,
  note: Schema.String,
  position: Position
})

const accountRows = (ask: Ask, id: AccountId) =>
  byId(AccountRow)(
    ask,
    "SELECT id, name, kind, on_budget, closed, note, position FROM configuration_accounts WHERE id = $id",
    id
  )

const GroupRow = Schema.Struct({ id: CategoryGroupId, name: GroupName, hidden: Schema.Int, position: Position })

const groupRows = (ask: Ask, id: CategoryGroupId) =>
  byId(GroupRow)(ask, "SELECT id, name, hidden, position FROM configuration_groups WHERE id = $id", id)

const CategoryIdRow = Schema.Struct({ id: CategoryId })

const holdsCategories = (ask: Ask, id: CategoryGroupId) =>
  byId(CategoryIdRow)(ask, "SELECT id FROM configuration_categories WHERE group_id = $id AND deleted = 0 LIMIT 1", id)
    .length > 0

const CategoryRow = Schema.Struct({
  id: CategoryId,
  group_id: CategoryGroupId,
  name: CategoryName,
  hidden: Schema.Int,
  note: Schema.String,
  target: Schema.NullOr(Schema.fromJsonString(Target)),
  position: Position,
  deleted: Schema.Int
})

const categoryRows = (ask: Ask, id: CategoryId) =>
  byId(CategoryRow)(
    ask,
    "SELECT id, group_id, name, hidden, note, target, position, deleted FROM configuration_categories WHERE id = $id",
    id
  )

const openedAgain = (row: typeof AccountRow.Type): ReadonlyArray<Event> => [
  events.accountOpened({
    id: row.id,
    name: row.name,
    kind: row.kind,
    onBudget: row.on_budget === 1,
    position: row.position
  }),
  ...(row.closed === 1 ? [events.accountClosed({ id: row.id })] : []),
  ...(row.note === "" ? [] : [events.accountNoted({ id: row.id, note: row.note })])
]

const addedAgain = (row: typeof GroupRow.Type): ReadonlyArray<Event> => [
  events.groupAdded({ id: row.id, name: row.name, position: row.position }),
  ...(row.hidden === 1 ? [events.groupHidden({ id: row.id })] : [])
]

const targetBack = (row: typeof CategoryRow.Type): Event =>
  row.target === null ? events.targetRemoved({ id: row.id }) : events.targetSet({ id: row.id, target: row.target })

export const reverse = reversing([
  on(events.budgetRenamed, (ask) => budgetRows(ask).map((row) => events.budgetRenamed({ name: row.name }))),
  on(events.enteredClearedSet, (ask) =>
    budgetRows(ask).map((row) => events.enteredClearedSet({ cleared: row.entered_cleared === 1 }))
  ),
  on(events.accountOpened, (ask, { id }) => (accountRows(ask, id).length === 0 ? [events.accountRemoved({ id })] : [])),
  on(events.accountRemoved, (ask, { id }) => accountRows(ask, id).flatMap(openedAgain)),
  on(events.accountRenamed, (ask, { id }) =>
    accountRows(ask, id).map((row) => events.accountRenamed({ id, name: row.name }))
  ),
  on(events.accountNoted, (ask, { id }) =>
    accountRows(ask, id).map((row) => events.accountNoted({ id, note: row.note }))
  ),
  on(events.accountMoved, (ask, { id }) =>
    accountRows(ask, id).map((row) => events.accountMoved({ id, position: row.position }))
  ),
  on(events.accountClosed, (ask, { id }) =>
    accountRows(ask, id).flatMap((row) => (row.closed === 1 ? [] : [events.accountReopened({ id })]))
  ),
  on(events.accountReopened, (ask, { id }) =>
    accountRows(ask, id).flatMap((row) => (row.closed === 0 ? [] : [events.accountClosed({ id })]))
  ),
  on(events.groupAdded, (ask, { id }) => (groupRows(ask, id).length === 0 ? [events.groupDeleted({ id })] : [])),
  on(events.groupDeleted, (ask, { id }) => (holdsCategories(ask, id) ? [] : groupRows(ask, id).flatMap(addedAgain))),
  on(events.groupRenamed, (ask, { id }) =>
    groupRows(ask, id).map((row) => events.groupRenamed({ id, name: row.name }))
  ),
  on(events.groupMoved, (ask, { id }) =>
    groupRows(ask, id).map((row) => events.groupMoved({ id, position: row.position }))
  ),
  on(events.groupHidden, (ask, { id }) =>
    groupRows(ask, id).flatMap((row) => (row.hidden === 1 ? [] : [events.groupShown({ id })]))
  ),
  on(events.groupShown, (ask, { id }) =>
    groupRows(ask, id).flatMap((row) => (row.hidden === 0 ? [] : [events.groupHidden({ id })]))
  ),
  on(events.categoryAdded, (ask, { id }) =>
    categoryRows(ask, id).length === 0 ? [events.categoryDeleted({ id, replacement: id })] : []
  ),
  on(events.categoryDeleted, (ask, { id }) =>
    categoryRows(ask, id).flatMap((row) => (row.deleted === 1 ? [] : [events.categoryRestored({ id })]))
  ),
  on(events.categoryRestored, (ask, { id }) =>
    categoryRows(ask, id).flatMap((row) => (row.deleted === 0 ? [] : [events.categoryDeleted({ id, replacement: id })]))
  ),
  on(events.categoryRenamed, (ask, { id }) =>
    categoryRows(ask, id).map((row) => events.categoryRenamed({ id, name: row.name }))
  ),
  on(events.categoryNoted, (ask, { id }) =>
    categoryRows(ask, id).map((row) => events.categoryNoted({ id, note: row.note }))
  ),
  on(events.categoryHidden, (ask, { id }) =>
    categoryRows(ask, id).flatMap((row) => (row.hidden === 1 ? [] : [events.categoryShown({ id })]))
  ),
  on(events.categoryShown, (ask, { id }) =>
    categoryRows(ask, id).flatMap((row) => (row.hidden === 0 ? [] : [events.categoryHidden({ id })]))
  ),
  on(events.categoryMoved, (ask, { id }) =>
    categoryRows(ask, id).map((row) => events.categoryMoved({ id, groupId: row.group_id, position: row.position }))
  ),
  on(events.targetSet, (ask, { id }) => categoryRows(ask, id).map(targetBack)),
  on(events.targetRemoved, (ask, { id }) => categoryRows(ask, id).map(targetBack))
])
