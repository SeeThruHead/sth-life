import { Option } from "effect"
import { chosenSource, coverGroups, coverMonths, shortIn, sourcesOf, steppedFrom } from "./covering.ts"
import type { PickerGroup } from "../../components/transactions/CategoryPicker.ts"
import type { CoverLine, CoverMonths } from "../../components/budget/CoverPanel.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { categoriesOf, neededIn, targetDate, targetIn } from "../../../domains/configuration/Category.ts"
import type { Category, CategoryGroup, Target } from "../../../domains/configuration/Category.ts"
import {
  assignedLastMonth,
  breakdownOf,
  matches,
  monthOf,
  monthTotals,
  overspentCount,
  readyToAssign,
  spendingOf,
  spentLastMonth,
  targetFunding,
  totalsFor,
  underfundedBy,
  underfundedTotal
} from "../../../domains/transactions/BudgetMonth.ts"
import type { Goal, Totals } from "../../../domains/transactions/BudgetMonth.ts"
import type { BudgetMonth, CategoryMonth } from "../../../domains/transactions/BudgetMonth.ts"
import { fundingState, progressOf, statusOf } from "../../../domains/transactions/Funding.ts"
import type { Status } from "../../../domains/transactions/Funding.ts"
import type { CategoryId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type {
  CategoryLine,
  GroupLine,
  MoveChoiceGroup,
  Opened as OpenedLine,
  Tone
} from "../../components/budget/BudgetTable.ts"
import { endKey } from "../../../domains/transactions/Assigning.ts"
import type { Breakdown } from "../../components/budget/MonthHeader.ts"
import type { Checked } from "../../components/controls/Checkbox.ts"
import type { BadgeState } from "../../components/budget/AvailableBadge.ts"
import { typedAmount } from "./target.ts"
import type { TargetDraft } from "./target.ts"
import { money, monthTitle, statusText } from "../../lib/format.ts"
import { Message, isAllSelected } from "./update.ts"
import type { Month } from "../../../kernel/Month.ts"
import type { Data, Model } from "./update.ts"

export type Table = {
  readonly allCollapsed: boolean
  readonly checked: Checked
  readonly groups: ReadonlyArray<GroupLine>
  readonly empty: string
}

const toneOf = (status: Status): Tone => {
  if (status._tag === "Overspent") return "danger"

  return status._tag === "MoreNeeded" ? "warning" : "quiet"
}

const amount = (value: number) => ({ text: money(value), muted: value === 0 })

const moveText = (available: number): string =>
  available > 0 ? `Move ${money(available)} to another category` : "No money to move"

const moveChoices = (
  groups: ReadonlyArray<CategoryGroup>,
  month: BudgetMonth,
  here: CategoryId
): ReadonlyArray<MoveChoiceGroup> => [
  { group: "", items: [{ value: endKey({ _tag: "ReadyToAssign" }), label: "Ready to Assign" }] },
  ...groups.map((group) => ({
    group: group.name,
    items: group.categories
      .filter((category) => category.id !== here)
      .map((category) => ({
        value: endKey({ _tag: "Category", categoryId: category.id }),
        label: category.name,
        note: money(monthOf(month, category.id).available)
      }))
  }))
]

const openedFor = (
  ui: Model,
  groups: ReadonlyArray<CategoryGroup>,
  month: BudgetMonth,
  category: Category,
  entry: CategoryMonth
): OpenedLine => {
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
      return {
        _tag: "Moving",
        title: "Move Money",
        text: moveText(entry.available),
        amount: opened.text,
        direction: "To",
        other: opened.other,
        choices: moveChoices(groups, month, category.id)
      }
  }
}

export const categoryLine = (ui: Model, data: Data, category: Category): CategoryLine => {
  const month = data.month
  const entry = monthOf(month, category.id)
  const spent = milliunits(Math.max(0, 0 - entry.activity))
  const target = neededIn(category, month.month)
  const asked = targetIn(category, month.month)

  const status = statusOf({
    assigned: entry.assigned,
    spent,
    available: entry.available,
    target,
    targetDate: asked === null ? null : targetDate(asked)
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
    opened: openedFor(ui, data.groups, month, category, entry),
    dragging: Option.exists(ui.dragging, (drag) => drag._tag === "Category" && drag.categoryId === category.id),
    dropBefore: Option.exists(ui.over, (drop) => drop._tag === "Category" && drop.categoryId === category.id)
  }
}

const checkedOf = (ui: Model, ids: ReadonlyArray<CategoryId>): Checked => {
  if (isAllSelected(ui, ids)) return "all"

  return ids.some((id) => ui.selected.includes(id)) ? "some" : "none"
}

const addingIn = (ui: Model, group: CategoryGroup) =>
  ui.opened._tag === "Adding" && ui.opened.groupId === group.id
    ? Option.some({ text: ui.opened.name.value, errors: Form.errors(ui.opened.name), saving: ui.saving !== null })
    : Option.none()

const draggingGroup = (ui: Model): boolean => Option.exists(ui.dragging, (drag) => drag._tag === "Group")

const groupLine = (ui: Model, data: Data, group: CategoryGroup): GroupLine => {
  const totals = totalsFor(
    data.month,
    group.categories.map((category) => category.id)
  )

  return {
    id: group.id,
    name: group.name,
    collapsed: ui.collapsed.includes(group.id) || draggingGroup(ui),
    checked: checkedOf(
      ui,
      group.categories.map((category) => category.id)
    ),
    assigned: money(totals.assigned),
    activity: money(totals.activity),
    available: money(totals.available),
    adding: addingIn(ui, group),
    dragging: Option.exists(ui.dragging, (drag) => drag._tag === "Group" && drag.groupId === group.id),
    dropBefore: Option.exists(ui.over, (drop) => drop._tag === "Group" && drop.groupId === group.id),
    categories: group.categories.map((category) => categoryLine(ui, data, category))
  }
}

const shown = (ui: Model, month: BudgetMonth, category: Category): boolean => {
  const query = ui.search.trim().toLowerCase()

  if (query !== "" && !category.name.toLowerCase().includes(query)) return false

  return matches(ui.filter, neededIn(category, month.month), monthOf(month, category.id))
}

const visible = (data: Data, ui: Model): ReadonlyArray<CategoryGroup> =>
  data.groups
    .map((group) => ({ ...group, categories: group.categories.filter((category) => shown(ui, data.month, category)) }))
    .filter((group) => group.categories.length > 0 || ui.filter === "all")

const emptyText = (ui: Model): string =>
  ui.filter !== "all" || ui.search !== ""
    ? "No categories match the current filter."
    : "No categories yet. Add a category group to get started."

export const tableFrom = (data: Data, ui: Model): Table => ({
  empty: emptyText(ui),
  allCollapsed: data.groups.length > 0 && ui.collapsed.length === data.groups.length,
  checked: checkedOf(
    ui,
    categoriesOf(data.groups).map((category) => category.id)
  ),
  groups: visible(data, ui).map((group) => groupLine(ui, data, group))
})

const goalsFor = (categories: ReadonlyArray<Category>, month: BudgetMonth): ReadonlyArray<Goal> =>
  categories.map((category) => ({ categoryId: category.id, target: neededIn(category, month.month) }))

export const goalsOf = (groups: ReadonlyArray<CategoryGroup>, month: BudgetMonth): ReadonlyArray<Goal> =>
  goalsFor(categoriesOf(groups), month)

const signed = (value: number): string => (value >= 0 ? `+${money(value)}` : money(value))

export type Header = {
  readonly month: string
  readonly ready: string
  readonly negative: boolean
  readonly breakdown: Option.Option<Breakdown>
  readonly assign: Option.Option<{
    readonly tab: "auto" | "manually"
    readonly underfunded: number
    readonly assignedLastMonth: string
    readonly spentLastMonth: string
    readonly anyLastMonth: boolean
    readonly anyAssigned: boolean
    readonly anyAvailable: boolean
  }>
}

const breakdownFor = (month: BudgetMonth): Breakdown => {
  const parts = breakdownOf(month)
  const title = monthTitle(month.month)

  return {
    added: money(parts.leftover + parts.inflows),
    leftover: signed(parts.leftover),
    inflows: signed(parts.inflows),
    inflowsLabel: `Inflow: Ready to Assign transactions in ${title}`,
    taken: money(Math.abs(parts.assigned)),
    assigned: `-${money(Math.abs(parts.assigned))}`,
    assignedLabel: `Assigned in ${title}`,
    total: signed(parts.ready),
    positive: parts.ready >= 0
  }
}

export const headerFrom = (data: Data, ui: Model): Header => {
  const ready = readyToAssign(data.month)
  const ids = categoriesOf(data.groups).map((category) => category.id)
  const totals = monthTotals(data.month)

  return {
    month: monthTitle(data.month.month),
    ready: money(ready),
    negative: ready < 0,
    breakdown: ui.opened._tag === "Breakdown" ? Option.some(breakdownFor(data.month)) : Option.none(),
    assign:
      ui.opened._tag === "AssignMenu"
        ? Option.some({
            tab: ui.opened.tab,
            underfunded: underfundedTotal(data.month, goalsOf(data.groups, data.month)),
            assignedLastMonth: money(assignedLastMonth(data.month, ids)),
            spentLastMonth: money(spentLastMonth(data.month, ids)),
            anyLastMonth: data.month.lastMonth.length > 0,
            anyAssigned: totals.assigned !== 0,
            anyAvailable: totals.available !== 0
          })
        : Option.none()
  }
}

export const overspentOf = (data: Data): number => overspentCount(data.month)

export const addingGroup = (ui: Model) =>
  ui.opened._tag === "AddingGroup"
    ? Option.some({ text: ui.opened.name.value, errors: Form.errors(ui.opened.name), saving: ui.saving !== null })
    : Option.none()

const stateOf = (total: number): BadgeState => {
  if (total > 0) return "funded"

  return total < 0 ? "overspent" : "zero"
}

const totalsShown = (labels: readonly [string, string, string], totals: Totals): TotalsShown => ({
  labels,
  assigned: money(totals.assigned),
  activity: money(totals.activity),
  activityNegative: totals.activity < 0,
  available: { state: stateOf(totals.available), amount: money(totals.available) }
})

export type TotalsShown = {
  readonly labels: readonly [string, string, string]
  readonly assigned: string
  readonly activity: string
  readonly activityNegative: boolean
  readonly available: { readonly state: BadgeState; readonly amount: string }
}

export type TargetShown =
  | { readonly _tag: "None" }
  | {
      readonly _tag: "Shown"
      readonly label: string
      readonly amount: string
      readonly progress: number
      readonly tone: "good" | "warn" | "bad"
      readonly funded: string
      readonly stillNeeded: Option.Option<string>
      readonly snooze: Snooze
    }
  | { readonly _tag: "Editing"; readonly draft: TargetDraft; readonly saving: boolean }

export type Snooze = { readonly snoozed: boolean; readonly month: string }

export type InspectorShown =
  | {
      readonly _tag: "Summary"
      readonly totals: TotalsShown
      readonly autoOpen: boolean
      readonly underfunded: boolean
      readonly lastMonth: boolean
      readonly spentLastMonth: boolean
      readonly anyAssigned: boolean
      readonly anyAvailable: boolean
    }
  | {
      readonly _tag: "Selection"
      readonly title: string
      readonly subtitle: string
      readonly totals: TotalsShown
      readonly single: Option.Option<{
        readonly targetOpen: boolean
        readonly hasTarget: boolean
        readonly target: TargetShown
        readonly notesOpen: boolean
        readonly note: string
      }>
      readonly autoOpen: boolean
      readonly underfunded: string
      readonly assignedLastMonth: string
      readonly spentLastMonth: string
      readonly anyAssigned: boolean
      readonly anyAvailable: boolean
      readonly overspent: Option.Option<{ readonly categoryId: CategoryId; readonly by: string }>
    }

const kindLabels: { readonly [kind in Target["_tag"]]: string } = {
  Weekly: "Weekly",
  Monthly: "Monthly",
  Yearly: "Yearly",
  Custom: "Custom"
}

const toneOfShare = (share: number): "good" | "warn" | "bad" => {
  if (share >= 1) return "good"

  return share > 0.5 ? "warn" : "bad"
}

const targetShown = (ui: Model, category: Category, entry: CategoryMonth, month: Month): TargetShown => {
  if (Option.isSome(ui.inspector.editing))
    return { _tag: "Editing", draft: ui.inspector.editing.value, saving: ui.saving === "target" }
  const target = category.target

  if (target === null) return { _tag: "None" }
  const share = target.amount > 0 ? Math.min(1, entry.assigned / target.amount) : 0
  const short = underfundedBy(neededIn(category, month), entry)

  return {
    _tag: "Shown",
    label: `${kindLabels[target._tag]} Target`,
    amount: money(target.amount),
    progress: share,
    tone: toneOfShare(share),
    funded: `${money(entry.assigned)} of ${money(target.amount)}`,
    stillNeeded: short > 0 ? Option.some(money(short)) : Option.none(),
    snooze: { snoozed: targetIn(category, month) === null, month: monthTitle(month) }
  }
}

const shownAmount = (value: number): string => (value === 0 ? "" : money(value))

type Chosen = { readonly category: Category; readonly group: CategoryGroup }

const selectionOf = (data: Data, ui: Model): ReadonlyArray<Chosen> =>
  data.groups.flatMap((group) =>
    group.categories.filter((category) => ui.selected.includes(category.id)).map((category) => ({ category, group }))
  )

const singleShown = (data: Data, ui: Model, category: Category) => ({
  targetOpen: !ui.inspector.closed.includes("target"),
  hasTarget: category.target !== null,
  target: targetShown(ui, category, monthOf(data.month, category.id), data.month.month),
  notesOpen: !ui.inspector.closed.includes("notes"),
  note: Option.getOrElse(ui.inspector.note, () => category.note)
})

const summaryOf = (data: Data, ui: Model): InspectorShown => {
  const ids = categoriesOf(data.groups).map((category) => category.id)
  const totals = monthTotals(data.month)

  return {
    _tag: "Summary",
    totals: totalsShown(["Total Budgeted", "Total Activity", "Total Available"], totals),
    autoOpen: !ui.inspector.closed.includes("auto"),
    underfunded: underfundedTotal(data.month, goalsOf(data.groups, data.month)) > 0,
    lastMonth: assignedLastMonth(data.month, ids) > 0,
    spentLastMonth: spentLastMonth(data.month, ids) > 0,
    anyAssigned: totals.assigned !== 0,
    anyAvailable: totals.available !== 0
  }
}

export const inspectorFrom = (data: Data, ui: Model): InspectorShown => {
  const picked = selectionOf(data, ui)
  const first = picked[0]

  if (first === undefined) return summaryOf(data, ui)
  const chosen = picked.map((entry) => entry.category)
  const ids = chosen.map((category) => category.id)
  const totals = totalsFor(data.month, ids)
  const single = chosen.length === 1

  return {
    _tag: "Selection",
    title: single ? first.category.name : `${chosen.length} Categories Selected`,
    subtitle: single ? first.group.name : chosen.map((category) => category.name).join(", "),
    totals: totalsShown(["Assigned", "Activity", "Available"], totals),
    single: single ? Option.some(singleShown(data, ui, first.category)) : Option.none(),
    autoOpen: !ui.inspector.closed.includes("auto"),
    underfunded: shownAmount(underfundedTotal(data.month, goalsFor(chosen, data.month))),
    assignedLastMonth: shownAmount(assignedLastMonth(data.month, ids)),
    spentLastMonth: shownAmount(spentLastMonth(data.month, ids)),
    anyAssigned: totals.assigned !== 0,
    anyAvailable: totals.available !== 0,
    overspent: single ? overspentBy(data, first.category.id) : Option.none()
  }
}

const overspentBy = (data: Data, categoryId: CategoryId): Option.Option<{ categoryId: CategoryId; by: string }> => {
  const available = monthOf(data.month, categoryId).available

  return available < 0 ? Option.some({ categoryId, by: money(0 - available) }) : Option.none()
}

const per = (kind: TargetDraft["kind"]): string => (kind === "Weekly" ? "/week" : "")

export const editorChoices = (draft: TargetDraft) => {
  const typed = money(typedAmount(draft))

  return {
    nextLabel: draft.kind === "Yearly" ? "Next year I want to" : "Next month I want to",
    nextOptions: [
      { value: "set_aside" as const, label: `Set aside another ${typed}${per(draft.kind)}` },
      { value: "refill" as const, label: `Refill up to ${typed}${per(draft.kind)}` }
    ],
    behaviorOptions: [
      { value: "set_aside" as const, label: `Set aside ${typed}` },
      { value: "refill" as const, label: `Fill up to ${typed}` },
      { value: "balance" as const, label: `Have a balance of ${typed}` }
    ]
  }
}

export const escapeClears = (ui: Model): boolean => {
  if (ui.selected.length === 0) return false

  if (ui.opened._tag !== "Closed") return false

  if (Option.isSome(ui.inspector.editing)) return false

  return Option.isNone(ui.inspector.note)
}

export type CoverShown = {
  readonly lines: ReadonlyArray<CoverLine>
  readonly left: string
  readonly any: boolean
  readonly empty: string
  readonly months: Option.Option<CoverMonths<Message>>
  readonly groups: ReadonlyArray<PickerGroup>
  readonly chosen: string
  readonly shown: string
  readonly open: boolean
  readonly query: string
  readonly giving: string
}

const monthsShown = (data: Data, at: Month | null): Option.Option<CoverMonths<Message>> => {
  const months = coverMonths(data)

  if (months.length < 2) return Option.none()
  const showing = at ?? data.month.month

  const stepping = (step: -1 | 1) =>
    steppedFrom(months, showing, step) === undefined ? Option.none() : Option.some(Message.SteppedCoverMonth({ step }))

  return Option.some({ name: monthTitle(showing), earlier: stepping(-1), later: stepping(1) })
}

const nothingToCover = (data: Data, at: Month | null): string => {
  if (at !== null) return `Nothing is assigned in ${monthTitle(at)} to cover with.`

  if (coverMonths(data).length > 1)
    return `Nothing in ${monthTitle(data.month.month)} has money to cover with. Try a later month.`

  return "No category has money to cover with, and Ready to Assign is empty."
}

export type AssignSheetShown = {
  readonly categoryId: CategoryId
  readonly name: string
  readonly available: string
  readonly amount: string
  readonly typing: boolean
  readonly need: Option.Option<string>
  readonly snooze: Option.Option<boolean>
}

const typedShown = (text: string): string => {
  const first = text.slice(0, 1)

  if (first === "+" || first === "-") return `${first === "-" ? "−" : "+"} $${text.slice(1).trim()}`

  return `$${text}`
}

export const assignSheetFrom = (data: Data, ui: Model): Option.Option<AssignSheetShown> => {
  const opened = ui.opened

  if (opened._tag !== "Assigning") return Option.none()
  const category = categoriesOf(data.groups).find((each) => each.id === opened.categoryId)

  if (category === undefined) return Option.none()
  const month = data.month.month
  const entry = monthOf(data.month, category.id)
  const short = underfundedBy(neededIn(category, month), entry)

  return Option.some({
    categoryId: category.id,
    name: category.name,
    available: money(entry.available),
    amount: opened.text === "" ? money(entry.assigned) : typedShown(opened.text),
    typing: opened.text !== "",
    need: short > 0 ? Option.some(`Assign ${money(short)} more to reach the target`) : Option.none(),
    snooze: category.target === null ? Option.none() : Option.some(targetIn(category, month) === null)
  })
}

export const coverFrom = (data: Data, ui: Model): Option.Option<CoverShown> => {
  const opened = ui.opened

  if (opened._tag !== "Covering") return Option.none()
  const shorts = shortIn(data, opened.scope)
  const left = shorts.reduce((total, short) => total + short.shortfall.short, 0)
  const chosen = chosenSource(data, opened.at, opened.from)

  return Option.some({
    lines: shorts.map((short) => ({ name: short.category.name, short: money(0 - short.shortfall.short) })),
    left: money(left),
    any: sourcesOf(data, opened.at).length > 0,
    empty: nothingToCover(data, opened.at),
    months: monthsShown(data, opened.at),
    groups: coverGroups(data, opened.at, opened.query, chosen?.key ?? ""),
    chosen: chosen?.key ?? "",
    shown: chosen === undefined ? "" : (chosen.category?.name ?? "Ready to Assign"),
    open: opened.picking,
    query: opened.query,
    giving: money(Math.min(left, chosen?.has ?? 0))
  })
}
