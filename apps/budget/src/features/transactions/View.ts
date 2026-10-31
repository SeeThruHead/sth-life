import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Month } from "../../kernel/Month.ts"
import { Account, AccountName, AccountType, openedAs } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryGroup, CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { BudgetMonth } from "../../domains/transactions/BudgetMonth.ts"
import { Cleared, Flag, Transaction } from "../../domains/transactions/Transaction.ts"
import { Placement } from "../../domains/transactions/Ledger.ts"

export const BudgetView = Schema.Struct({
  name: BudgetName,
  firstMonth: Month,
  today: Day,
  accounts: Schema.Array(Account),
  groups: Schema.Array(CategoryGroup),
  month: BudgetMonth,
  transactions: Schema.Array(Transaction)
})
export type BudgetView = typeof BudgetView.Type

export { openedAs }
export { AccountName, AccountType, BudgetName, CategoryName, Cleared, Flag, GroupName, Placement }
