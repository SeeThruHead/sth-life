import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { BudgetId } from "../../kernel/Ids.ts"
import { BudgetName, NoBudget } from "../../domains/configuration/Budget.ts"
import { BudgetNotFound } from "../../domains/budgets/List.ts"

export const BudgetSummary = Schema.Struct({ id: BudgetId, name: Schema.NullOr(BudgetName) })
export type BudgetSummary = typeof BudgetSummary.Type

export const BudgetList = Schema.Struct({ open: BudgetId, budgets: Schema.Array(BudgetSummary) })
export type BudgetList = typeof BudgetList.Type

export const ListBudgets = Action.query("ListBudgets", {
  description:
    "Every budget the person has, oldest first, each with its name (null while it is not started yet), and which one is open. Every other tool reads and changes the open budget. names: false leaves the names out.",
  input: { names: Schema.optionalKey(Schema.Boolean) },
  success: BudgetList,
  error: Schema.Never
})

export const OpenBudget = Action.command("OpenBudget", {
  description: "Open another of the person's budgets; every other tool then reads and changes it.",
  input: { budgetId: BudgetId },
  success: Schema.Void,
  error: BudgetNotFound
})

export const NewBudget = Action.command("NewBudget", {
  description:
    "Add a budget and open it. Given a name it starts this month with that name; without one it is empty, and is started like a first budget: CreateBudget names it, or StartYnabCopy copies YNAB into it.",
  input: { name: Schema.optionalKey(BudgetName) },
  success: Schema.Struct({ budgetId: BudgetId }),
  error: Schema.Never
})

export const CopyBudget = Action.command("CopyBudget", {
  description:
    "Make a fresh start from the open budget: a new budget named name, starting this month, with the same category groups and categories (hidden ones stay hidden) but none of its accounts, transactions, assignments or targets. The new budget opens; the old one stays as it was.",
  input: { name: BudgetName },
  success: Schema.Struct({ budgetId: BudgetId }),
  error: NoBudget
})

export const RenameBudget = Action.command("RenameBudget", {
  description: "Rename the open budget.",
  input: { name: BudgetName },
  success: Schema.Void,
  error: NoBudget
})

export const DeleteBudget = Action.command("DeleteBudget", {
  description:
    "Delete one of the person's budgets: it no longer lists or opens. If it was open, the oldest remaining one opens, and deleting the last one leaves an empty budget to start. Deleting the budget the YNAB copy writes into stops the copy; YNAB itself is never changed.",
  input: { budgetId: BudgetId },
  success: Schema.Struct({ open: BudgetId }),
  error: BudgetNotFound
})

export const BudgetsApi = RpcGroup.make(
  ListBudgets.rpc,
  OpenBudget.rpc,
  NewBudget.rpc,
  CopyBudget.rpc,
  RenameBudget.rpc,
  DeleteBudget.rpc
)

export const BudgetsTools = Toolkit.make(
  ListBudgets.tool,
  OpenBudget.tool,
  NewBudget.tool,
  CopyBudget.tool,
  RenameBudget.tool,
  DeleteBudget.tool
)
