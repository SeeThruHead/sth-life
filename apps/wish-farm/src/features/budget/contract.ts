import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { BudgetUnavailable } from "../../domains/budget/Budget.ts"
import { Connection } from "../../domains/budget/Connection.ts"

export { Connection }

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

export const Refreshed = Schema.Struct({
  connected: Schema.Boolean,
  incomes: Schema.Int,
  expenses: Schema.Int,
  removed: Schema.Int,
  skipped: Schema.Array(Schema.String)
})
export type Refreshed = typeof Refreshed.Type

export const RefreshFromBudget = Action.command("RefreshFromBudget", {
  description:
    "Pull the plan from the connected budget: scheduled inflows become income, scheduled outflows become named expenses, targets with no schedule add up into one expense, a dated target is a one-off, cash is Ready to Assign. Entries pulled before are updated in place or removed; entries added by hand are left alone. Running it twice on the same budget gives the same plan.",
  input: { source: Source },
  success: Refreshed,
  error: BudgetUnavailable
})
