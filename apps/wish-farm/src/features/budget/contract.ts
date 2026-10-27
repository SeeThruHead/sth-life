import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Private from "@sth-life/framework/Private.ts"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Cents } from "../../kernel/Money.ts"
import { BudgetUnavailable } from "../../domains/budget/Budget.ts"
import { Connection } from "../../domains/budget/Connection.ts"

export { Connection }

const Label = Private.name(Schema.String)

const Source = Schema.optionalKey(Schema.Literal("ynab"))

export const ConnectBudget = Action.command("ConnectBudget", {
  description:
    "Connect a budget app with its personal access token (YNAB: Account Settings, Developer Settings, New Token). wish-farm checks the token, picks the most recently changed budget, and keeps the token encrypted on the server.",
  input: { token: Schema.String.check(Schema.isNonEmpty({ message: "Paste your token" })), source: Source },
  success: Connection,
  error: BudgetUnavailable
})

export const DisconnectBudget = Action.command("DisconnectBudget", {
  description: "Forget the connected budget and its token. The plan keeps what it last pulled in.",
  input: { source: Source },
  success: Schema.Void,
  error: Schema.Never
})

export const GetBudgetConnection = Action.query("GetBudgetConnection", {
  description: "Which budget is connected, if any, and since when.",
  input: { source: Source },
  success: Schema.NullOr(Connection),
  error: Schema.Never
})

export const BudgetCategoryView = Schema.Struct({ categoryId: Schema.String, name: Label })
export type BudgetCategoryView = typeof BudgetCategoryView.Type

export const GetBudgetCategories = Action.query("GetBudgetCategories", {
  description:
    "The connected budget's spending categories (not Wish Farm's own, not hidden), to link fun money or another hand-entered expense to the category its money is assigned to (AddExpense or ChangeExpense categoryId). Empty when no budget is connected.",
  input: { source: Source },
  success: Schema.Array(BudgetCategoryView),
  error: BudgetUnavailable
})

const Target = Schema.NullOr(Schema.Struct({ amount: Cents, by: Schema.NullOr(Day) }))

export const TargetProposals = Schema.Struct({
  changes: Schema.Array(Schema.Struct({ categoryId: Schema.String, name: Label, now: Target, want: Target })),
  missing: Schema.Array(Label),
  extra: Schema.Array(Label)
})
export type TargetProposals = typeof TargetProposals.Type

export const YnabPreview = Schema.Struct({
  changes: Schema.Array(
    Schema.Struct({
      kind: Schema.Literals(["target", "unschedule", "complete"]),
      name: Label,
      amount: Schema.NullOr(Cents),
      date: Schema.NullOr(Day)
    })
  )
})
export type YnabPreview = typeof YnabPreview.Type

export const Refreshed = Schema.Struct({
  connected: Schema.Boolean,
  incomes: Schema.Int,
  expenses: Schema.Int,
  removed: Schema.Int,
  skipped: Schema.Array(Label),
  bought: Schema.optionalKey(Schema.Array(Label)),
  unmatched: Schema.optionalKey(Schema.Int),
  targets: Schema.optionalKey(TargetProposals),
  ynab: Schema.optionalKey(YnabPreview)
})
export type Refreshed = typeof Refreshed.Type

export const RefreshFromBudget = Action.command("RefreshFromBudget", {
  description:
    'Names and amounts in the answer read "hidden" when the person hides them from agents. Pull the plan from the connected budget: scheduled inflows become income, scheduled outflows become named expenses, targets with no schedule add up into one expense, a dated target is a one-off, cash is Ready to Assign. Entries pulled before are updated in place or removed; entries added by hand are left alone. Running it twice on the same budget gives the same plan.',
  input: { source: Source },
  success: Refreshed,
  error: BudgetUnavailable
})

export const SetBudgetSync = Action.command("SetBudgetSync", {
  description:
    "Turn keeping YNAB in step on or off. When on, every refresh sets each Wish Farm category's target to what the plan puts into that wish this month (set aside that much more this month), clears the target of a wish the plan isn't funding this month, and sets the target of each category an expense is linked to (fun money's category) to what that expense comes to this month. It never adds scheduled transactions, and removes any it made before.",
  input: { keepInStep: Schema.Boolean },
  success: Schema.NullOr(Connection),
  error: Schema.Never
})

export const KeepBudgetInStep = Action.command("KeepBudgetInStep", {
  description:
    "Bring YNAB in step with the plan once, now, even if keeping it in step after each refresh is off: set Wish Farm targets as the last refresh previewed. It runs in the background; GetBudgetConnection's lastSync says how it went.",
  input: { source: Source },
  success: Schema.Void,
  error: Schema.Never
})

export const BudgetApi = RpcGroup.make(
  ConnectBudget.rpc,
  DisconnectBudget.rpc,
  GetBudgetConnection.rpc,
  GetBudgetCategories.rpc,
  RefreshFromBudget.rpc,
  SetBudgetSync.rpc,
  KeepBudgetInStep.rpc
)

export const BudgetTools = Toolkit.make(
  ConnectBudget.tool,
  DisconnectBudget.tool,
  GetBudgetConnection.tool,
  GetBudgetCategories.tool,
  RefreshFromBudget.tool,
  SetBudgetSync.tool,
  KeepBudgetInStep.tool
)
