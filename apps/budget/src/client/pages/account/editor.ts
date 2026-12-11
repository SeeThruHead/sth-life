import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { TargetDateInput } from "../../../domains/configuration/Category.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import { assignedFrom, typedAmount } from "../../../domains/transactions/Assigning.ts"
import { Flag, Memo, Payee } from "../../../domains/transactions/Transaction.ts"
import {
  RepeatChoice,
  scheduleStartProblem,
  shareOf,
  splitLinesOf,
  splitProblem
} from "../../../features/transactions/View.ts"
import type { Budgeted, DraftSplitLine } from "../../../features/transactions/View.ts"
import type { Assignment, SplitShare, Transaction } from "../../../domains/transactions/Transaction.ts"
import { CategoryId, TransactionId } from "../../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../../kernel/Money.ts"
import { moneyText } from "../../../kernel/MoneyInput.ts"

const dateForm = Form.make({ date: TargetDateInput })

export const transferPrefix = "Transfer: "

export const SplitDraft = Schema.Struct({
  category: Schema.String,
  memo: Schema.String,
  outflow: Schema.String,
  inflow: Schema.String
})

export type SplitDraft = typeof SplitDraft.Type

export const Picking = Schema.Struct({ line: Schema.NullOr(Schema.Int), query: Schema.String })

export type Picking = typeof Picking.Type

export const Draft = Schema.Struct({
  transactionId: Schema.Option(TransactionId),
  date: Form.Text,
  payee: Schema.String,
  category: Schema.String,
  memo: Schema.String,
  outflow: Schema.String,
  inflow: Schema.String,
  outflowWas: Milliunits,
  inflowWas: Milliunits,
  flag: Flag,
  repeat: RepeatChoice,
  lines: Schema.Array(SplitDraft),
  splitError: Schema.NullOr(Schema.String),
  splitOpen: Schema.Boolean,
  picking: Schema.NullOr(Picking)
})

export type Draft = typeof Draft.Type

export const splitKey = "split"

export const transferKey = "transfer:"

export const categoryKey = (assignment: Assignment): string => {
  switch (assignment._tag) {
    case "Split":
      return splitKey
    case "Category":
      return `category:${assignment.categoryId}`
    case "ReadyToAssign":
      return "ready"
    default:
      return ""
  }
}

export const payeeText = (transaction: Transaction, accounts: ReadonlyArray<Account>): string => {
  const assignment = transaction.assignment

  if (assignment._tag !== "Transfer") return transaction.payee
  const other = accounts.find((account) => account.id === assignment.accountId)

  return other === undefined ? transaction.payee : `${transferPrefix}${other.name}`
}

export const newDraft = (today: Day): Draft => ({
  transactionId: Option.none(),
  date: Form.filled(today),
  payee: "",
  category: "",
  memo: "",
  outflow: "",
  inflow: "",
  outflowWas: milliunits(0),
  inflowWas: milliunits(0),
  flag: "none",
  repeat: "never",
  lines: [],
  splitError: null,
  splitOpen: false,
  picking: null
})

export const draftOf = (transaction: Transaction, accounts: ReadonlyArray<Account>): Draft => {
  const outflow = milliunits(Math.max(0, 0 - transaction.amount))
  const inflow = milliunits(Math.max(0, transaction.amount))

  return {
    transactionId: Option.some(transaction.id),
    date: Form.filled(transaction.date),
    payee: payeeText(transaction, accounts),
    category: categoryKey(transaction.assignment),
    memo: transaction.memo,
    outflow: outflow === 0 ? "" : moneyText(outflow),
    inflow: inflow === 0 ? "" : moneyText(inflow),
    outflowWas: outflow,
    inflowWas: inflow,
    flag: transaction.flag,
    repeat: "never",
    lines: transaction.assignment._tag === "Split" ? transaction.assignment.lines.map(shareDraft) : [],
    splitError: null,
    splitOpen: false,
    picking: null
  }
}

const shareDraft = (share: SplitShare): SplitDraft => ({
  category: share.categoryId === null ? "ready" : `category:${share.categoryId}`,
  memo: share.memo,
  outflow: share.amount < 0 ? moneyText(milliunits(0 - share.amount)) : "",
  inflow: share.amount > 0 ? moneyText(share.amount) : ""
})

export const flagFrom = (value: string): Flag => (Schema.is(Flag)(value) ? value : "none")

const blankLine: SplitDraft = { category: "", memo: "", outflow: "", inflow: "" }

const linesFor = (draft: Draft, key: string): ReadonlyArray<SplitDraft> => {
  if (key !== splitKey) return []

  if (draft.lines.length > 0) return draft.lines

  return [{ ...blankLine, outflow: draft.outflow, inflow: draft.inflow }, blankLine]
}

const line = (draft: Draft, index: number, change: (entry: SplitDraft) => SplitDraft): Draft => ({
  ...draft,
  lines: draft.lines.map((entry, at) => (at === index ? change(entry) : entry)),
  splitError: null
})

export const EditorMessage = defineMessageUnion({
  TypedDate: { text: Schema.String },
  TypedPayee: { text: Schema.String },
  ChoseCategory: { key: Schema.String },
  TypedMemo: { text: Schema.String },
  TypedOutflow: { text: Schema.String },
  TypedInflow: { text: Schema.String },
  ChoseFlag: { flag: Flag },
  ChoseRepeat: { repeat: RepeatChoice },
  ChoseLineCategory: { index: Schema.Int, key: Schema.String },
  TypedLineMemo: { index: Schema.Int, text: Schema.String },
  TypedLineOutflow: { index: Schema.Int, text: Schema.String },
  TypedLineInflow: { index: Schema.Int, text: Schema.String },
  AddedLine: {},
  OpenedSplit: {},
  ClosedSplit: {},
  RemovedLine: { index: Schema.Int },
  OpenedPicker: { line: Schema.NullOr(Schema.Int) },
  SearchedCategories: { text: Schema.String },
  ClosedPicker: {}
})

export type EditorMessage = typeof EditorMessage.Type

export const edited = (draft: Draft, message: EditorMessage): Draft =>
  EditorMessage.match(message, {
    TypedDate: ({ text }) => dateForm.edit(draft, "date", text),
    TypedPayee: ({ text }) => ({ ...draft, payee: text }),
    ChoseCategory: ({ key }) => chosen(draft, key),
    OpenedPicker: ({ line: at }) => ({ ...draft, picking: { line: at, query: "" } }),
    SearchedCategories: ({ text }) =>
      draft.picking === null ? draft : { ...draft, picking: { ...draft.picking, query: text } },
    ClosedPicker: () => ({ ...draft, picking: null }),
    OpenedSplit: () => ({ ...draft, splitOpen: true }),
    ClosedSplit: () =>
      Option.match(splitCheck(draft), {
        onNone: () => ({ ...draft, splitOpen: false, splitError: null }),
        onSome: (problem) => ({ ...draft, splitError: problem })
      }),
    TypedMemo: ({ text }) => ({ ...draft, memo: text }),
    TypedOutflow: ({ text }) => ({ ...draft, outflow: typedAmount(text), inflow: "" }),
    TypedInflow: ({ text }) => ({ ...draft, inflow: typedAmount(text), outflow: "" }),
    ChoseFlag: ({ flag }) => ({ ...draft, flag }),
    ChoseRepeat: ({ repeat }) => ({ ...draft, repeat }),
    ChoseLineCategory: ({ index, key }) => ({
      ...line(draft, index, (entry) => ({ ...entry, category: key })),
      picking: null
    }),
    TypedLineMemo: ({ index, text }) => line(draft, index, (entry) => ({ ...entry, memo: text })),
    TypedLineOutflow: ({ index, text }) =>
      line(draft, index, (entry) => ({ ...entry, outflow: typedAmount(text), inflow: "" })),
    TypedLineInflow: ({ index, text }) =>
      line(draft, index, (entry) => ({ ...entry, inflow: typedAmount(text), outflow: "" })),
    AddedLine: () => ({ ...draft, lines: [...draft.lines, blankLine] }),
    RemovedLine: ({ index }) => ({ ...draft, lines: draft.lines.filter((_, at) => at !== index), splitError: null })
  })

const chosen = (draft: Draft, key: string): Draft =>
  key.startsWith(transferKey)
    ? { ...draft, payee: `${transferPrefix}${key.slice(transferKey.length)}`, category: "", lines: [], picking: null }
    : {
        ...draft,
        category: key,
        lines: linesFor(draft, key),
        splitError: null,
        splitOpen: key === splitKey,
        picking: null
      }

export type Saving = {
  readonly date: Day
  readonly payee: Payee
  readonly assignment: Assignment
  readonly memo: Memo
  readonly amount: Milliunits
  readonly flag: Flag
  readonly repeat: RepeatChoice
  readonly transferCategory: CategoryId | null
}

const assignmentOf = (draft: Draft, accounts: ReadonlyArray<Account>): Assignment => {
  const transfer = accounts.find((account) => draft.payee === `${transferPrefix}${account.name}`)

  if (transfer !== undefined) return { _tag: "Transfer", accountId: transfer.id }

  if (draft.category === "ready") return { _tag: "ReadyToAssign" }

  if (draft.category === splitKey) return { _tag: "Split", lines: splitLinesOf(draftLines(draft)).map(shareOf) }

  const category = categoryOf(draft)

  return category === null ? { _tag: "None" } : { _tag: "Category", categoryId: category }
}

const categoryOf = (draft: Draft): CategoryId | null =>
  draft.category.startsWith("category:") ? CategoryId.make(draft.category.slice("category:".length)) : null

const amountOf = (text: string, was: Milliunits): number => Option.getOrElse(assignedFrom(text, was), () => was)

const lineAmount = (entry: SplitDraft): number =>
  Option.getOrElse(assignedFrom(entry.inflow, milliunits(0)), () => 0) -
  Option.getOrElse(assignedFrom(entry.outflow, milliunits(0)), () => 0)

export const draftLines = (draft: Draft): ReadonlyArray<DraftSplitLine> =>
  draft.lines.map((entry) => ({
    to: lineTarget(entry.category),
    amount: milliunits(lineAmount(entry)),
    memo: Memo.make(entry.memo.trim().slice(0, 500))
  }))

const lineTarget = (key: string): Budgeted | null => {
  if (key === "ready") return { _tag: "ReadyToAssign" }

  return key.startsWith("category:")
    ? { _tag: "Category", categoryId: CategoryId.make(key.slice("category:".length)) }
    : null
}

export const draftAmount = (draft: Draft): Milliunits =>
  milliunits(amountOf(draft.inflow, draft.inflowWas) - amountOf(draft.outflow, draft.outflowWas))

const splitCheck = (draft: Draft): Option.Option<string> =>
  draft.category === splitKey ? splitProblem(draftLines(draft), draftAmount(draft)) : Option.none()

const startProblem = (draft: Draft, date: Day, today: Day): Option.Option<string> =>
  draft.repeat === "never" || Option.isSome(draft.transactionId) ? Option.none() : scheduleStartProblem(date, today)

export const submitted = (
  draft: Draft,
  accounts: ReadonlyArray<Account>,
  today: Day
): { readonly draft: Draft; readonly saving: Option.Option<Saving> } => {
  const checked = dateForm.submit(draft)
  const splitting = splitCheck(draft)

  if (Option.isSome(splitting))
    return { draft: { ...checked.draft, splitError: splitting.value }, saving: Option.none() }
  const problem = Option.flatMap(checked.values, ({ date }) => startProblem(draft, date, today))

  if (Option.isSome(problem))
    return {
      draft: { ...draft, date: { _tag: "Invalid", value: draft.date.value, errors: [problem.value] } },
      saving: Option.none()
    }

  return {
    draft: checked.draft,
    saving: Option.map(checked.values, ({ date }) => ({
      date,
      payee: Payee.make(draft.payee.trim().slice(0, 100)),
      assignment: assignmentOf(draft, accounts),
      memo: Memo.make(draft.memo.trim().slice(0, 500)),
      amount: draftAmount(draft),
      flag: draft.flag,
      repeat: draft.repeat,
      transferCategory: categoryOf(draft)
    }))
  }
}
