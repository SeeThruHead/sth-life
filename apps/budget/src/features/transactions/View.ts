import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Month } from "../../kernel/Month.ts"
import { Account, AccountName, AccountType, openedAs } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryGroup, CategoryName, GroupName, Target } from "../../domains/configuration/Category.ts"
import { BudgetMonth, monthOf, readyToAssign } from "../../domains/transactions/BudgetMonth.ts"
import { Cleared, Flag, Transaction } from "../../domains/transactions/Transaction.ts"
import {
  Repeat,
  RepeatChoice,
  Upcoming,
  repeatChoiceFrom,
  repeatChoices,
  repeatOf,
  repeatText,
  scheduleStartProblem
} from "../../domains/transactions/Schedule.ts"
import {
  AccountMonth,
  CategoryActivity,
  Placement,
  shareOf,
  splitLeft,
  splitLineOf,
  splitLinesOf,
  splitProblem
} from "../../domains/transactions/Ledger.ts"
import type { Budgeted, DraftSplitLine, SplitLine } from "../../domains/transactions/Ledger.ts"

export const BudgetView = Schema.Struct({
  name: BudgetName,
  firstMonth: Month,
  enteredCleared: Schema.Boolean,
  today: Day,
  accounts: Schema.Array(Account),
  groups: Schema.Array(CategoryGroup),
  month: BudgetMonth,
  transactions: Schema.Array(Transaction),
  scheduled: Schema.Array(Upcoming),
  balances: Schema.Array(AccountMonth),
  activity: Schema.Array(CategoryActivity)
})
export type BudgetView = typeof BudgetView.Type

export {
  monthOf,
  openedAs,
  readyToAssign,
  repeatChoiceFrom,
  repeatChoices,
  repeatOf,
  repeatText,
  scheduleStartProblem,
  shareOf,
  splitLeft,
  splitLineOf,
  splitLinesOf,
  splitProblem
}
export type { Budgeted, DraftSplitLine, SplitLine }
export {
  AccountName,
  AccountType,
  BudgetName,
  Repeat,
  RepeatChoice,
  Upcoming,
  CategoryName,
  Cleared,
  Flag,
  GroupName,
  Placement,
  Target
}
