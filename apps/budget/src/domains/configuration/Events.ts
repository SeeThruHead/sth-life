import { Events, State } from "@livestore/livestore"
import { Schema } from "effect"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountKind, AccountName } from "./Account.ts"
import { BudgetName, Currency, Position } from "./Budget.ts"
import { CategoryName, GroupName, Target } from "./Category.ts"

const { integer, real, text } = State.SQLite

export const tables = {
  budget: State.SQLite.table({
    name: "configuration_budget",
    columns: {
      key: text({ primaryKey: true }),
      name: text(),
      currency: text(),
      first_month: text(),
      entered_cleared: integer({ default: 1 })
    }
  }),
  accounts: State.SQLite.table({
    name: "configuration_accounts",
    columns: {
      id: text({ primaryKey: true }),
      name: text(),
      kind: text(),
      on_budget: integer(),
      closed: integer({ default: 0 }),
      note: text({ default: "" }),
      position: real()
    }
  }),
  groups: State.SQLite.table({
    name: "configuration_groups",
    columns: {
      id: text({ primaryKey: true }),
      name: text(),
      hidden: integer({ default: 0 }),
      position: real()
    }
  }),
  categories: State.SQLite.table({
    name: "configuration_categories",
    columns: {
      id: text({ primaryKey: true }),
      group_id: text(),
      name: text(),
      hidden: integer({ default: 0 }),
      note: text({ default: "" }),
      target: text({ nullable: true }),
      snoozed: text({ nullable: true }),
      position: real(),
      deleted: integer({ default: 0 })
    }
  })
}

const account = { id: AccountId }
const group = { id: CategoryGroupId }
const category = { id: CategoryId }

export const events = {
  budgetCreated: Events.synced({
    name: "v1.BudgetCreated",
    schema: Schema.Struct({ name: BudgetName, currency: Currency, firstMonth: Month })
  }),
  budgetRenamed: Events.synced({ name: "v1.BudgetRenamed", schema: Schema.Struct({ name: BudgetName }) }),
  enteredClearedSet: Events.synced({
    name: "v1.EnteredClearedSet",
    schema: Schema.Struct({ cleared: Schema.Boolean })
  }),
  accountOpened: Events.synced({
    name: "v1.AccountOpened",
    schema: Schema.Struct({
      ...account,
      name: AccountName,
      kind: AccountKind,
      onBudget: Schema.Boolean,
      position: Position
    })
  }),
  accountRenamed: Events.synced({
    name: "v1.AccountRenamed",
    schema: Schema.Struct({ ...account, name: AccountName })
  }),
  accountNoted: Events.synced({ name: "v1.AccountNoted", schema: Schema.Struct({ ...account, note: Schema.String }) }),
  accountRemoved: Events.synced({ name: "v1.AccountRemoved", schema: Schema.Struct(account) }),
  accountClosed: Events.synced({ name: "v1.AccountClosed", schema: Schema.Struct(account) }),
  accountReopened: Events.synced({ name: "v1.AccountReopened", schema: Schema.Struct(account) }),
  accountMoved: Events.synced({ name: "v1.AccountMoved", schema: Schema.Struct({ ...account, position: Position }) }),
  groupAdded: Events.synced({
    name: "v1.GroupAdded",
    schema: Schema.Struct({ ...group, name: GroupName, position: Position })
  }),
  groupRenamed: Events.synced({ name: "v1.GroupRenamed", schema: Schema.Struct({ ...group, name: GroupName }) }),
  groupMoved: Events.synced({ name: "v1.GroupMoved", schema: Schema.Struct({ ...group, position: Position }) }),
  groupHidden: Events.synced({ name: "v1.GroupHidden", schema: Schema.Struct(group) }),
  groupShown: Events.synced({ name: "v1.GroupShown", schema: Schema.Struct(group) }),
  groupDeleted: Events.synced({ name: "v1.GroupDeleted", schema: Schema.Struct(group) }),
  categoryAdded: Events.synced({
    name: "v1.CategoryAdded",
    schema: Schema.Struct({ ...category, groupId: CategoryGroupId, name: CategoryName, position: Position })
  }),
  categoryRenamed: Events.synced({
    name: "v1.CategoryRenamed",
    schema: Schema.Struct({ ...category, name: CategoryName })
  }),
  categoryNoted: Events.synced({
    name: "v1.CategoryNoted",
    schema: Schema.Struct({ ...category, note: Schema.String })
  }),
  categoryHidden: Events.synced({ name: "v1.CategoryHidden", schema: Schema.Struct(category) }),
  categoryShown: Events.synced({ name: "v1.CategoryShown", schema: Schema.Struct(category) }),
  categoryMoved: Events.synced({
    name: "v1.CategoryMoved",
    schema: Schema.Struct({ ...category, groupId: CategoryGroupId, position: Position })
  }),
  targetSet: Events.synced({ name: "v1.TargetSet", schema: Schema.Struct({ ...category, target: Target }) }),
  targetRemoved: Events.synced({ name: "v1.TargetRemoved", schema: Schema.Struct(category) }),
  targetSnoozed: Events.synced({ name: "v1.TargetSnoozed", schema: Schema.Struct({ ...category, month: Month }) }),
  targetWoken: Events.synced({ name: "v1.TargetWoken", schema: Schema.Struct(category) }),
  categoryDeleted: Events.synced({
    name: "v1.CategoryDeleted",
    schema: Schema.Struct({ ...category, replacement: CategoryId })
  }),
  categoryRestored: Events.synced({ name: "v1.CategoryRestored", schema: Schema.Struct(category) })
}

const targetJson = Schema.encodeSync(Schema.fromJsonString(Target))

const flag = (value: boolean) => (value ? 1 : 0)

export const materializers = State.SQLite.materializers(events, {
  "v1.BudgetCreated": ({ name, currency, firstMonth }) =>
    tables.budget.insert({ key: "budget", name, currency, first_month: firstMonth }).onConflict("key", "ignore"),
  "v1.BudgetRenamed": ({ name }) => tables.budget.update({ name }).where({ key: "budget" }),
  "v1.EnteredClearedSet": ({ cleared }) =>
    tables.budget.update({ entered_cleared: flag(cleared) }).where({ key: "budget" }),
  "v1.AccountOpened": ({ id, name, kind, onBudget, position }) =>
    tables.accounts.insert({ id, name, kind, on_budget: flag(onBudget), position }).onConflict("id", "ignore"),
  "v1.AccountRenamed": ({ id, name }) => tables.accounts.update({ name }).where({ id }),
  "v1.AccountNoted": ({ id, note }) => tables.accounts.update({ note }).where({ id }),
  "v1.AccountRemoved": ({ id }) => tables.accounts.delete().where({ id }),
  "v1.AccountClosed": ({ id }) => tables.accounts.update({ closed: 1 }).where({ id }),
  "v1.AccountReopened": ({ id }) => tables.accounts.update({ closed: 0 }).where({ id }),
  "v1.AccountMoved": ({ id, position }) => tables.accounts.update({ position }).where({ id }),
  "v1.GroupAdded": ({ id, name, position }) => tables.groups.insert({ id, name, position }).onConflict("id", "ignore"),
  "v1.GroupRenamed": ({ id, name }) => tables.groups.update({ name }).where({ id }),
  "v1.GroupMoved": ({ id, position }) => tables.groups.update({ position }).where({ id }),
  "v1.GroupHidden": ({ id }) => tables.groups.update({ hidden: 1 }).where({ id }),
  "v1.GroupShown": ({ id }) => tables.groups.update({ hidden: 0 }).where({ id }),
  "v1.GroupDeleted": ({ id }, { query }) =>
    query(tables.categories.count().where({ group_id: id, deleted: 0 })) === 0
      ? tables.groups.delete().where({ id })
      : [],
  "v1.CategoryAdded": ({ id, groupId, name, position }) =>
    tables.categories.insert({ id, group_id: groupId, name, position }).onConflict("id", "ignore"),
  "v1.CategoryRenamed": ({ id, name }) => tables.categories.update({ name }).where({ id }),
  "v1.CategoryNoted": ({ id, note }) => tables.categories.update({ note }).where({ id }),
  "v1.CategoryHidden": ({ id }) => tables.categories.update({ hidden: 1 }).where({ id }),
  "v1.CategoryShown": ({ id }) => tables.categories.update({ hidden: 0 }).where({ id }),
  "v1.CategoryMoved": ({ id, groupId, position }) =>
    tables.categories.update({ group_id: groupId, position }).where({ id }),
  "v1.TargetSet": ({ id, target }) => tables.categories.update({ target: targetJson(target) }).where({ id }),
  "v1.TargetRemoved": ({ id }) => tables.categories.update({ target: null }).where({ id }),
  "v1.TargetSnoozed": ({ id, month }) => tables.categories.update({ snoozed: month }).where({ id }),
  "v1.TargetWoken": ({ id }) => tables.categories.update({ snoozed: null }).where({ id }),
  "v1.CategoryDeleted": ({ id }) => tables.categories.update({ deleted: 1 }).where({ id }),
  "v1.CategoryRestored": ({ id }) => tables.categories.update({ deleted: 0 }).where({ id })
})
