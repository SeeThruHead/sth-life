import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { BeforeBudget, NoBudget } from "../../domains/configuration/Budget.ts"
import { CategoryNotFound } from "../../domains/configuration/Category.ts"
import { MovedAmount, MoveToItself } from "../../domains/transactions/Assigning.ts"
import { Budgeted } from "../../domains/transactions/Ledger.ts"
import { MonthView } from "./MonthView.ts"

const amounts =
  "Amounts are whole milliunits: $12.34 is 12340, and month is YYYY-MM, no earlier than the budget's first month."

export const AssignMoney = Action.command("AssignMoney", {
  description: `Set what a category has assigned in a month, replacing what was there (0 clears it). ${amounts}`,
  input: { categoryId: CategoryId, month: Month, amount: Milliunits },
  success: Schema.Void,
  error: Schema.Union([NoBudget, BeforeBudget, CategoryNotFound])
})

export const MoveMoney = Action.command("MoveMoney", {
  description: `Move money in a month from one place to another: a category ({ _tag: "Category", categoryId }) or Ready to Assign ({ _tag: "ReadyToAssign" }). amount is more than zero. fromMonth takes the money from a category's assignment in another month (usually a later one you budgeted ahead), for example to cover this month's overspending with next month's money; it needs a category on both ends. ${amounts}`,
  input: {
    month: Month,
    fromMonth: Schema.optionalKey(Month),
    from: Budgeted,
    to: Budgeted,
    amount: MovedAmount
  },
  success: Schema.Void,
  error: Schema.Union([NoBudget, BeforeBudget, CategoryNotFound, MoveToItself])
})

export const GetMonth = Action.query("GetMonth", {
  description: `One month of the budget, to answer how much is left in a category. readyToAssign is the money not yet given to any category. Then the shown category groups in order, each with its categories (hidden ones are left out). For each category: assigned is what was budgeted to it in that month; activity is what was spent from it in that month (negative; positive for refunds); available is what is left to spend, carried over from earlier months included, and negative means overspent. month defaults to the current month. ${amounts}`,
  input: { month: Schema.optionalKey(Month) },
  success: MonthView,
  error: Schema.Union([NoBudget, BeforeBudget])
})

export const MoneyApi = Action.rpcs(AssignMoney, MoveMoney, GetMonth)

export const MoneyTools = Action.tools(AssignMoney, MoveMoney, GetMonth)
