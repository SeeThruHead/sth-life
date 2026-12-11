import { Day } from "@sth-life/kernel/Day.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import type { Account, AccountKind } from "../../domains/configuration/Account.ts"
import { Memo, Payee } from "../../domains/transactions/Transaction.ts"
import type { Assignment, Cleared, Flag, Transaction } from "../../domains/transactions/Transaction.ts"
import { AccountId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Every } from "../../domains/transactions/Schedule.ts"
import type { Upcoming } from "../../domains/transactions/Schedule.ts"
import { dollars } from "../../kernel/Money.ts"
import { categoryId } from "./budget.ts"

const uuid = (prefix: string, index: number) =>
  `01900000-0000-7000-8000-${prefix}${String(index).padStart(12 - prefix.length, "0")}`

export const accountId = (index: number) => AccountId.make(uuid("a", index))

const account = (index: number, name: string, kind: AccountKind, onBudget = true, closed = false): Account => ({
  id: accountId(index),
  name: AccountName.make(name),
  kind,
  onBudget,
  closed,
  note: ""
})

export const accounts: ReadonlyArray<Account> = [
  account(1, "Main Checking", "checking"),
  account(2, "Savings", "savings"),
  account(3, "Visa", "credit_card"),
  account(4, "RRSP", "other", false),
  account(5, "Old Chequing", "checking", true, true)
]

type Line = {
  readonly date: string
  readonly payee: string
  readonly category: number | null
  readonly memo: string
  readonly amount: number
  readonly cleared?: Cleared
  readonly flag?: Flag
  readonly transfer?: number
  readonly account?: number
  readonly inflow?: boolean
}

const lines: ReadonlyArray<Line> = [
  {
    date: "2026-02-15",
    payee: "ACME Corp",
    category: null,
    memo: "Bi-weekly paycheck",
    amount: 3500,
    inflow: true
  },
  { date: "2026-02-14", payee: "Uber Eats", category: 6, memo: "Valentine's Day dinner", amount: -127.43, flag: "red" },
  { date: "2026-02-13", payee: "Loblaws", category: 5, memo: "Weekly groceries", amount: -85.92 },
  { date: "2026-02-12", payee: "Shell Gas", category: 8, memo: "", amount: -45, cleared: "uncleared" },
  { date: "2026-02-11", payee: "Netflix", category: 7, memo: "Monthly subscription", amount: -15.99 },
  { date: "2026-02-10", payee: "Tim Hortons", category: 7, memo: "Morning latte", amount: -6.25 },
  {
    date: "2026-02-09",
    payee: "Transfer: Savings",
    category: null,
    memo: "Monthly savings transfer",
    amount: -500,
    transfer: 2
  },
  { date: "2026-02-08", payee: "Landlord Properties", category: 1, memo: "February rent", amount: -1800 },
  {
    date: "2026-02-07",
    payee: "Costco",
    category: 5,
    memo: "Groceries + cleaning supplies",
    amount: -112.5,
    flag: "blue"
  },
  { date: "2026-02-06", payee: "Walmart", category: null, memo: "", amount: -38.99, cleared: "uncleared" },
  { date: "2026-02-05", payee: "Bell Canada", category: 3, memo: "Internet bill", amount: -75 },
  { date: "2026-02-03", payee: "Tim Hortons", category: 7, memo: "Coffee and donut", amount: -5.75 },
  { date: "2026-02-01", payee: "ACME Corp", category: null, memo: "Bi-weekly paycheck", amount: 3500, inflow: true },
  {
    date: "2026-02-01",
    payee: "Hydro One",
    category: 2,
    memo: "January electricity",
    amount: -110.25,
    cleared: "reconciled"
  },
  { date: "2026-01-30", payee: "Canadian Tire", category: 8, memo: "", amount: -62.4, cleared: "reconciled" },
  {
    date: "2026-01-12",
    payee: "Amazon",
    category: 10,
    memo: "Annual renewal",
    amount: -139,
    flag: "green",
    cleared: "reconciled"
  },
  {
    date: "2026-02-09",
    payee: "Transfer: Main Checking",
    category: null,
    memo: "Monthly savings transfer",
    amount: 500,
    transfer: 1,
    account: 2
  },
  {
    date: "2026-01-01",
    payee: "Starting Balance",
    category: null,
    memo: "",
    amount: 9500,
    account: 2,
    cleared: "reconciled",
    inflow: true
  },
  {
    date: "2026-02-10",
    payee: "Air Canada",
    category: 12,
    memo: "Flights",
    amount: -1200,
    account: 3,
    cleared: "uncleared"
  }
]

const assignmentOf = (line: Line): Assignment => {
  if (line.category !== null) return { _tag: "Category", categoryId: categoryId(line.category) }

  if (line.transfer !== undefined) return { _tag: "Transfer", accountId: accountId(line.transfer) }

  return line.inflow === true ? { _tag: "ReadyToAssign" } : { _tag: "None" }
}

export const transactions: ReadonlyArray<Transaction> = lines.map((line, index) => ({
  id: TransactionId.make(uuid("e", index + 1)),
  accountId: accountId(line.account ?? 1),
  date: Day.make(line.date),
  payee: Payee.make(line.payee),
  assignment: assignmentOf(line),
  memo: Memo.make(line.memo),
  amount: dollars(line.amount),
  cleared: line.cleared ?? "cleared",
  flag: line.flag ?? "none"
}))

export const scheduleId = (index: number) => ScheduledTransactionId.make(uuid("d", index))

export const scheduled: ReadonlyArray<Upcoming> = [
  {
    id: scheduleId(1),
    accountId: accountId(1),
    next: Day.make("2026-03-01"),
    payee: Payee.make("Landlord"),
    assignment: { _tag: "Category", categoryId: categoryId(1) },
    memo: Memo.make("March rent"),
    amount: dollars(-1800),
    flag: "none",
    repeat: { _tag: "Months", every: Every.make(1) }
  }
]
