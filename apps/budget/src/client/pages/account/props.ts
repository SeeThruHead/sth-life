import { Option, Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { SignedMoneyInput } from "../../../kernel/MoneyInput.ts"
import type { ClosingView, ReconcileView } from "../../components/transactions/AccountHeader.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { categoriesOf } from "../../../domains/configuration/Category.ts"
import type { CategoryGroup } from "../../../domains/configuration/Category.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import {
  adjustmentFor,
  balancesOf,
  clearedBalance,
  needsCategory,
  newestFirst
} from "../../../domains/transactions/Transaction.ts"
import type { Assignment, Transaction } from "../../../domains/transactions/Transaction.ts"
import type { AccountId, CategoryId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Milliunits } from "../../../kernel/Money.ts"
import type { Checked } from "../../components/controls/Checkbox.ts"
import type {
  CategoryCell,
  CategoryOptions,
  EditorView,
  Line,
  RowView,
  ScheduledView
} from "../../components/transactions/Register.ts"
import { repeatChoices, repeatText, splitLeft } from "../../../features/transactions/View.ts"
import type { BudgetView, Upcoming } from "../../../features/transactions/View.ts"
import { money, slashDate, unsignedMoney } from "../../lib/format.ts"
import { draftAmount, draftLines, payeeText, splitKey, transferPrefix } from "./editor.ts"
import type { Draft } from "./editor.ts"
import { pickerGroups, shownCategory } from "./picker.ts"
import type { Model } from "./update.ts"

export type Page = {
  readonly accountId: Option.Option<AccountId>
  readonly accounts: ReadonlyArray<Account>
  readonly groups: ReadonlyArray<CategoryGroup>
  readonly transactions: ReadonlyArray<Transaction>
  readonly scheduled: ReadonlyArray<Upcoming>
  readonly month: BudgetView["month"]
  readonly today: Day
}

type Source = Omit<Page, "accountId">

type At = { readonly _tag: string } | { readonly _tag: "Account"; readonly accountId: AccountId }

const accountOf = (at: At): Option.Option<AccountId> => ("accountId" in at ? Option.some(at.accountId) : Option.none())

export const pageFrom = (source: Source, at: At): Page => ({
  accountId: accountOf(at),
  accounts: source.accounts,
  groups: source.groups,
  transactions: source.transactions,
  scheduled: source.scheduled,
  month: source.month,
  today: source.today
})

const nameOf = (page: Page, transaction: { readonly assignment: Assignment }): CategoryCell => {
  const assignment = transaction.assignment

  switch (assignment._tag) {
    case "None":
      return { _tag: "Needs" }
    case "Split":
      return { _tag: "Name", text: `Split (${String(assignment.lines.length)} categories)`, group: null }
    case "Transfer":
      return { _tag: "Transfer" }
    case "ReadyToAssign":
      return { _tag: "Name", text: "Inflow: Ready to Assign", group: null }
    case "Category":
      return {
        _tag: "Name",
        text: shareName(page, assignment.categoryId),
        group: groupName(page, assignment.categoryId)
      }
  }
}

const textOf = (cell: CategoryCell): string => (cell._tag === "Name" ? cell.text : "")

const groupedText = (cell: CategoryCell): string =>
  cell._tag === "Name" && cell.group !== null ? `${cell.group}: ${cell.text}` : textOf(cell)

const matches = (page: Page, query: string, transaction: Transaction): boolean =>
  [transaction.payee, transaction.memo, textOf(nameOf(page, transaction))].some((text) =>
    text.toLowerCase().includes(query)
  )

export const rowsOf = (page: Page, ui: Model): ReadonlyArray<Transaction> => {
  const query = ui.search.trim().toLowerCase()

  const own = Option.match(page.accountId, {
    onNone: () => page.transactions,
    onSome: (accountId) => page.transactions.filter((transaction) => transaction.accountId === accountId)
  })

  return newestFirst(own).filter((transaction) => query === "" || matches(page, query, transaction))
}

export const workingOf = (page: Page): Milliunits => balanceOf(page).working

export const clearedOf = (page: Page): Milliunits =>
  Option.match(page.accountId, {
    onNone: () => milliunits(0),
    onSome: (accountId) =>
      clearedBalance(page.transactions.filter((transaction) => transaction.accountId === accountId))
  })

const adjustmentText = (page: Page, balance: Form.Text): string | null =>
  Option.match(Schema.decodeOption(SignedMoneyInput)(balance.value), {
    onNone: () => null,
    onSome: (value) => {
      const adjustment = adjustmentFor(clearedOf(page), value)

      return adjustment === 0 ? null : money(adjustment)
    }
  })

export const reconcileView = (page: Page, ui: Model): Option.Option<ReconcileView> =>
  Option.map(ui.reconciling, (step) =>
    step._tag === "Asking"
      ? { _tag: "Asking", cleared: money(clearedOf(page)) }
      : { _tag: "Entering", balance: step.balance, adjustment: adjustmentText(page, step.balance) }
  )

export const accountName = (page: Page): string =>
  Option.match(page.accountId, {
    onNone: () => "All Accounts",
    onSome: (accountId) => page.accounts.find((account) => account.id === accountId)?.name ?? "Account"
  })

const flagOf = (transaction: Transaction): RowView["flag"] => (transaction.flag === "none" ? null : transaction.flag)

const shownPayee = (payee: string): string => (payee === "" ? "—" : payee)

const rowView = (page: Page, ui: Model, transaction: Transaction): RowView => ({
  id: transaction.id,
  selected: ui.selected.includes(transaction.id),
  flag: flagOf(transaction),
  needsCategory: needsCategory(transaction),
  date: slashDate(transaction.date),
  payee: shownPayee(payeeText(transaction, page.accounts)),
  category: nameOf(page, transaction),
  memo: transaction.memo,
  outflow: transaction.amount < 0 ? unsignedMoney(transaction.amount) : "",
  inflow: transaction.amount >= 0 ? unsignedMoney(transaction.amount) : "",
  cleared: transaction.cleared,
  splitOpen: !ui.closedSplits.includes(transaction.id),
  splits:
    transaction.assignment._tag === "Split"
      ? transaction.assignment.lines.map((share) => ({
          category: shareName(page, share.categoryId),
          group: share.categoryId === null ? null : groupName(page, share.categoryId),
          memo: share.memo,
          outflow: share.amount < 0 ? unsignedMoney(share.amount) : "",
          inflow: share.amount >= 0 ? unsignedMoney(share.amount) : ""
        }))
      : []
})

const groupName = (page: Page, categoryId: CategoryId): string | null =>
  page.groups.find((group) => group.categories.some((category) => category.id === categoryId))?.name ?? null

const shareName = (page: Page, categoryId: CategoryId | null): string =>
  categoryId === null
    ? "Inflow: Ready to Assign"
    : (categoriesOf(page.groups).find((category) => category.id === categoryId)?.name ?? "Unknown Category")

export const categoryOptions = (groups: ReadonlyArray<CategoryGroup>): CategoryOptions => [
  { group: "Inflow", items: [{ value: "ready", label: "Inflow: Ready to Assign" }] },
  ...groups.map((group) => ({
    group: group.name,
    items: group.categories.map((category) => ({ value: `category:${category.id}`, label: category.name }))
  }))
]

const otherAccounts = (page: Page): ReadonlyArray<Account> =>
  page.accounts.filter((account) =>
    Option.match(page.accountId, { onNone: () => true, onSome: (id) => id !== account.id })
  )

const payeesOf = (page: Page): ReadonlyArray<string> => [
  ...new Set(
    page.transactions.map((transaction) => transaction.payee).filter((payee) => !payee.startsWith(transferPrefix))
  ),
  ...otherAccounts(page).map((account) => `${transferPrefix}${account.name}`)
]

const placeholder = (was: number, label: string): string => (was > 0 ? money(was) : label)

export const editorView = (page: Page, draft: Draft, saving = false): EditorView => ({
  saving,
  date: draft.date,
  payee: draft.payee,
  payees: payeesOf(page),
  category: draft.category,
  categoryShown: shownCategory(page, draft.category),
  picking: draft.picking,
  pickerGroups: pickerGroups(page, draft.picking?.query ?? "", {
    chosen: draft.category,
    split: true,
    accounts: otherAccounts(page).filter((account) => !account.closed)
  }),
  linePickerGroups: pickerGroups(page, draft.picking?.query ?? "", {
    chosen: draft.lines[draft.picking?.line ?? -1]?.category ?? "",
    split: false,
    accounts: []
  }),
  memo: draft.memo,
  outflow: draft.outflow,
  inflow: draft.inflow,
  outflowPlaceholder: placeholder(draft.outflowWas, "Outflow"),
  inflowPlaceholder: placeholder(draft.inflowWas, "Inflow"),
  adding: Option.isNone(draft.transactionId),
  flag: draft.flag,
  repeat: draft.repeat,
  repeats: repeatChoices,
  splitting: draft.category === splitKey,
  splitOpen: draft.splitOpen,
  inflowSplit: draftAmount(draft) > 0,
  shares: draftLines(draft).map((line) => ({
    category: line.to === null ? "Category" : shareName(page, line.to._tag === "Category" ? line.to.categoryId : null),
    group: null,
    memo: line.memo,
    outflow: line.amount < 0 ? unsignedMoney(line.amount) : "",
    inflow: line.amount >= 0 ? unsignedMoney(line.amount) : ""
  })),
  total: money(draftAmount(draft)),
  lines: draft.lines.map((entry) => ({ ...entry, shown: shownCategory(page, entry.category) })),
  left: money(splitLeft(draftLines(draft), draftAmount(draft))),
  splitError: draft.splitError
})

const lineOf = (page: Page, ui: Model, transaction: Transaction): Line =>
  Option.match(
    Option.filter(ui.editing, (draft) => Option.contains(draft.transactionId, transaction.id)),
    {
      onNone: () => ({ _tag: "Row", row: rowView(page, ui, transaction) }),
      onSome: (draft) => ({
        _tag: "Editing",
        id: transaction.id,
        selected: ui.selected.includes(transaction.id),
        editor: editorView(page, draft, ui.saving)
      })
    }
  )

const checkedOf = (ui: Model, rows: ReadonlyArray<Transaction>): Checked => {
  if (ui.selected.length === 0) return "none"

  return ui.selected.length === rows.length ? "all" : "some"
}

const scheduledOf = (page: Page): ReadonlyArray<Upcoming> =>
  Option.match(page.accountId, {
    onNone: () => page.scheduled,
    onSome: (accountId) => page.scheduled.filter((upcoming) => upcoming.accountId === accountId)
  })

const scheduledView = (page: Page, upcoming: Upcoming): ScheduledView => ({
  id: upcoming.id,
  date: slashDate(upcoming.next),
  payee: shownPayee(upcoming.payee),
  category: groupedText(nameOf(page, upcoming)),
  memo: upcoming.memo,
  outflow: upcoming.amount < 0 ? unsignedMoney(upcoming.amount) : "",
  inflow: upcoming.amount >= 0 ? unsignedMoney(upcoming.amount) : "",
  repeat: repeatText(upcoming.repeat)
})

export type Shown = {
  readonly name: string
  readonly cleared: string
  readonly uncleared: string
  readonly working: string
  readonly checked: Checked
  readonly warnings: boolean
  readonly adding: Option.Option<EditorView>
  readonly lines: ReadonlyArray<Line>
  readonly scheduled: ReadonlyArray<ScheduledView>
  readonly closing: Option.Option<ClosingView>
}

const closingOf = (page: Page, ui: Model, name: string): Option.Option<ClosingView> =>
  Option.flatMap(page.accountId, (accountId) =>
    Option.map(Option.fromNullishOr(page.accounts.find((account) => account.id === accountId)), (account) => ({
      closed: account.closed,
      refused:
        ui.closeRefused === null
          ? null
          : `${name} holds ${money(ui.closeRefused)}. Bring it to $0.00 before closing it.`
    }))
  )

const balanceOf = (page: Page) => {
  const ids = Option.match(page.accountId, {
    onNone: () => page.accounts.map((account) => account.id),
    onSome: (accountId) => [accountId]
  })

  const each = ids.map((accountId) => balancesOf(page.transactions, accountId))

  return {
    cleared: milliunits(each.reduce((total, balance) => total + balance.cleared, 0)),
    uncleared: milliunits(each.reduce((total, balance) => total + balance.uncleared, 0)),
    working: milliunits(each.reduce((total, balance) => total + balance.working, 0))
  }
}

export const shownFrom = (page: Page, ui: Model): Shown => {
  const rows = rowsOf(page, ui)
  const balances = balanceOf(page)

  return {
    name: accountName(page),
    cleared: money(balances.cleared),
    uncleared: money(balances.uncleared),
    working: money(balances.working),
    checked: checkedOf(ui, rows),
    warnings: rows.some(needsCategory),
    adding: Option.flatMap(ui.editing, (draft) =>
      Option.isNone(draft.transactionId) ? Option.some(editorView(page, draft)) : Option.none()
    ),
    lines: rows.map((transaction) => lineOf(page, ui, transaction)),
    scheduled: scheduledOf(page).map((upcoming) => scheduledView(page, upcoming)),
    closing: closingOf(page, ui, accountName(page))
  }
}

export const moveTargets = (page: Page): ReadonlyArray<{ readonly id: string; readonly name: string }> =>
  page.accounts
    .filter((account) => !account.closed)
    .filter((account) => Option.match(page.accountId, { onNone: () => true, onSome: (id) => id !== account.id }))
    .map((account) => ({ id: account.id, name: account.name }))

export const firstMatch = (page: Page, draft: Draft): Option.Option<string> => {
  const view = editorView(page, draft)
  const groups = draft.picking === null || draft.picking.line === null ? view.pickerGroups : view.linePickerGroups

  return Option.fromUndefinedOr(groups[0]?.items[0]?.value)
}
