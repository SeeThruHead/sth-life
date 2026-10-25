import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { categoriesOf, targetDate } from "../../../domains/configuration/Category.ts"
import type { Category, CategoryGroup } from "../../../domains/configuration/Category.ts"
import { monthOf, spendingOf, targetFunding, totalsFor } from "../../../domains/transactions/BudgetMonth.ts"
import type { BudgetMonth, CategoryMonth } from "../../../domains/transactions/BudgetMonth.ts"
import { fundingState, progressOf, statusOf } from "../../../domains/transactions/Funding.ts"
import type { Status } from "../../../domains/transactions/Funding.ts"
import type { CategoryId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { CategoryLine, GroupLine, Opened as OpenedLine, Tone } from "../../components/budget/BudgetTable.ts"
import type { Checked } from "../../components/controls/Checkbox.ts"
import { money, statusText } from "../../lib/format.ts"
import { isAllSelected } from "./update.ts"
import type { Data, Model } from "./update.ts"

export type Table = {
  readonly allCollapsed: boolean
  readonly checked: Checked
  readonly groups: ReadonlyArray<GroupLine>
}

const toneOf = (status: Status): Tone => {
  if (status._tag === "Overspent") return "danger"

  return status._tag === "MoreNeeded" ? "warning" : "quiet"
}

const amount = (value: number) => ({ text: money(value), muted: value === 0 })

const moveText = (available: number): string => {
  if (available > 0) return `Move ${money(available)} to another category`
  if (available < 0) return `Cover ${money(-available)} from another category`

  return "No money to move"
}

const openedFor = (ui: Model, month: BudgetMonth, category: Category, entry: CategoryMonth): OpenedLine => {
  const opened = ui.opened
  if (!("categoryId" in opened) || opened.categoryId !== category.id) return { _tag: "Closed" }
  switch (opened._tag) {
    case "Renaming":
      return { _tag: "Renaming", text: opened.name.value, errors: Form.errors(opened.name) }
    case "Assigning":
      return { _tag: "Assigning", text: opened.text, placeholder: money(entry.assigned).replace("$", "") }
    case "Activity":
      return {
        _tag: "Activity",
        total: money(entry.activity),
        lines: spendingOf(month, category.id).map((spent) => ({
          payee: spent.payee === "" ? "—" : spent.payee,
          amount: money(spent.amount),
          inflow: spent.amount > 0
        }))
      }
    case "Moving":
      return { _tag: "Moving", text: moveText(entry.available) }
  }
}

export const categoryLine = (ui: Model, month: BudgetMonth, category: Category): CategoryLine => {
  const entry = monthOf(month, category.id)
  const spent = milliunits(Math.max(0, 0 - entry.activity))
  const target = category.target?.amount ?? null
  const status = statusOf({
    assigned: entry.assigned,
    spent,
    available: entry.available,
    target,
    targetDate: category.target === null ? null : targetDate(category.target)
  })

  return {
    id: category.id,
    name: category.name,
    target: target === null ? null : `Target: ${money(target)}`,
    status: { text: statusText(status), tone: toneOf(status) },
    progress: progressOf({ assigned: entry.assigned, spent, target }),
    assigned: amount(entry.assigned),
    activity: amount(entry.activity),
    available: {
      state: fundingState({ available: entry.available, ...targetFunding(target, entry) }),
      amount: money(entry.available)
    },
    selected: ui.selected.includes(category.id),
    opened: openedFor(ui, month, category, entry)
  }
}

const checkedOf = (ui: Model, ids: ReadonlyArray<CategoryId>): Checked => {
  if (isAllSelected(ui, ids)) return "all"

  return ids.some((id) => ui.selected.includes(id)) ? "some" : "none"
}

const addingIn = (ui: Model, group: CategoryGroup) =>
  ui.opened._tag === "Adding" && ui.opened.groupId === group.id
    ? Option.some({ text: ui.opened.name.value, errors: Form.errors(ui.opened.name) })
    : Option.none()

const groupLine = (ui: Model, month: BudgetMonth, group: CategoryGroup): GroupLine => {
  const totals = totalsFor(
    month,
    group.categories.map((category) => category.id)
  )

  return {
    id: group.id,
    name: group.name,
    collapsed: ui.collapsed.includes(group.id),
    checked: checkedOf(
      ui,
      group.categories.map((category) => category.id)
    ),
    assigned: money(totals.assigned),
    activity: money(totals.activity),
    available: money(totals.available),
    adding: addingIn(ui, group),
    categories: group.categories.map((category) => categoryLine(ui, month, category))
  }
}

export const tableFrom = (data: Data, ui: Model): Table => ({
  allCollapsed: data.groups.length > 0 && ui.collapsed.length === data.groups.length,
  checked: checkedOf(
    ui,
    categoriesOf(data.groups).map((category) => category.id)
  ),
  groups: data.groups.map((group) => groupLine(ui, data.month, group))
})
