import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { TargetDateInput } from "../../../domains/configuration/Category.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import { assignedFrom, typedAmount } from "../../../domains/transactions/Assigning.ts"
import { Flag, Memo, Payee } from "../../../domains/transactions/Transaction.ts"
import { RepeatChoice, scheduleStartProblem } from "../../../features/transactions/View.ts"
import type { Assignment, Transaction } from "../../../domains/transactions/Transaction.ts"
import { CategoryId, TransactionId } from "../../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../../kernel/Money.ts"
import { moneyText } from "../../../kernel/MoneyInput.ts"

const dateForm = Form.make({ date: TargetDateInput })

export const transferPrefix = "Transfer: "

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
  repeat: RepeatChoice
})
export type Draft = typeof Draft.Type

export const categoryKey = (assignment: Assignment): string => {
  switch (assignment._tag) {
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
  repeat: "never"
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
    repeat: "never"
  }
}

export const flagFrom = (value: string): Flag => (Schema.is(Flag)(value) ? value : "none")

export const EditorMessage = defineMessageUnion({
  TypedDate: { text: Schema.String },
  TypedPayee: { text: Schema.String },
  ChoseCategory: { key: Schema.String },
  TypedMemo: { text: Schema.String },
  TypedOutflow: { text: Schema.String },
  TypedInflow: { text: Schema.String },
  ChoseFlag: { flag: Flag },
  ChoseRepeat: { repeat: RepeatChoice }
})
export type EditorMessage = typeof EditorMessage.Type

export const edited = (draft: Draft, message: EditorMessage): Draft =>
  EditorMessage.match(message, {
    TypedDate: ({ text }) => dateForm.edit(draft, "date", text),
    TypedPayee: ({ text }) => ({ ...draft, payee: text }),
    ChoseCategory: ({ key }) => ({ ...draft, category: key }),
    TypedMemo: ({ text }) => ({ ...draft, memo: text }),
    TypedOutflow: ({ text }) => ({ ...draft, outflow: typedAmount(text), inflow: "" }),
    TypedInflow: ({ text }) => ({ ...draft, inflow: typedAmount(text), outflow: "" }),
    ChoseFlag: ({ flag }) => ({ ...draft, flag }),
    ChoseRepeat: ({ repeat }) => ({ ...draft, repeat })
  })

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

  const category = categoryOf(draft)

  return category === null ? { _tag: "None" } : { _tag: "Category", categoryId: category }
}

const categoryOf = (draft: Draft): CategoryId | null =>
  draft.category.startsWith("category:") ? CategoryId.make(draft.category.slice("category:".length)) : null

const amountOf = (text: string, was: Milliunits): number => Option.getOrElse(assignedFrom(text, was), () => was)

const startProblem = (draft: Draft, date: Day, today: Day): Option.Option<string> =>
  draft.repeat === "never" || Option.isSome(draft.transactionId) ? Option.none() : scheduleStartProblem(date, today)

export const submitted = (
  draft: Draft,
  accounts: ReadonlyArray<Account>,
  today: Day
): { readonly draft: Draft; readonly saving: Option.Option<Saving> } => {
  const checked = dateForm.submit(draft)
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
      amount: milliunits(amountOf(draft.inflow, draft.inflowWas) - amountOf(draft.outflow, draft.outflowWas)),
      flag: draft.flag,
      repeat: draft.repeat,
      transferCategory: categoryOf(draft)
    }))
  }
}
