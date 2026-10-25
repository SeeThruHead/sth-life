import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { BeforeBudget, NoBudget } from "../../domains/configuration/Budget.ts"
import { CategoryNotFound } from "../../domains/configuration/Category.ts"
import { MovedAmount, MoveToItself } from "../../domains/transactions/Assigning.ts"
import { Budgeted } from "../../domains/transactions/Ledger.ts"

const amounts =
  "Amounts are whole milliunits: $12.34 is 12340, and month is YYYY-MM, no earlier than the budget's first month."

export const AssignMoney = Action.command("AssignMoney", {
  description: `Set what a category has assigned in a month, replacing what was there (0 clears it). ${amounts}`,
  input: { categoryId: CategoryId, month: Month, amount: Milliunits },
  success: Schema.Void,
  error: Schema.Union([NoBudget, BeforeBudget, CategoryNotFound])
})

export const MoveMoney = Action.command("MoveMoney", {
  description: `Move money in a month from one place to another: a category ({ _tag: "Category", categoryId }) or Ready to Assign ({ _tag: "ReadyToAssign" }). amount is more than zero. ${amounts}`,
  input: { month: Month, from: Budgeted, to: Budgeted, amount: MovedAmount },
  success: Schema.Void,
  error: Schema.Union([NoBudget, BeforeBudget, CategoryNotFound, MoveToItself])
})

export const MoneyApi = RpcGroup.make(AssignMoney.rpc, MoveMoney.rpc)

export const MoneyTools = Toolkit.make(AssignMoney.tool, MoveMoney.tool)
