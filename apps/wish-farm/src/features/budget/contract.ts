import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Cents } from "../../kernel/Money.ts"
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

const Target = Schema.NullOr(Schema.Struct({ amount: Cents, by: Schema.NullOr(Day) }))

export const TargetProposals = Schema.Struct({
  changes: Schema.Array(Schema.Struct({ categoryId: Schema.String, name: Schema.String, now: Target, want: Target })),
  missing: Schema.Array(Schema.String),
  extra: Schema.Array(Schema.String)
})
export type TargetProposals = typeof TargetProposals.Type

export const YnabPreview = Schema.Struct({
  changes: Schema.Array(
    Schema.Struct({
      kind: Schema.Literals(["target", "schedule", "move", "unschedule"]),
      name: Schema.String,
      amount: Schema.NullOr(Cents),
      date: Schema.NullOr(Day)
    })
  ),
  problems: Schema.Array(Schema.String)
})
export type YnabPreview = typeof YnabPreview.Type

export const Refreshed = Schema.Struct({
  connected: Schema.Boolean,
  incomes: Schema.Int,
  expenses: Schema.Int,
  removed: Schema.Int,
  skipped: Schema.Array(Schema.String),
  targets: Schema.optionalKey(TargetProposals),
  ynab: Schema.optionalKey(YnabPreview)
})
export type Refreshed = typeof Refreshed.Type

export const RefreshFromBudget = Action.command("RefreshFromBudget", {
  description:
    "Pull the plan from the connected budget: scheduled inflows become income, scheduled outflows become named expenses, targets with no schedule add up into one expense, a dated target is a one-off, cash is Ready to Assign. Entries pulled before are updated in place or removed; entries added by hand are left alone. Running it twice on the same budget gives the same plan.",
  input: { source: Source },
  success: Refreshed,
  error: BudgetUnavailable
})

export const SetBudgetSync = Action.command("SetBudgetSync", {
  description:
    "Choose how wish-farm keeps YNAB in step with the plan: payFrom is the YNAB account wishes are paid from (purchases and transfers are scheduled from it), and keepInStep turns on updating YNAB after every refresh: each Wish Farm category's target becomes its wish's cost by the day the plan fills it, and each wish gets one scheduled transaction on that day, marked \"Wish Farm: <wish id>\" in its memo. Only what wish-farm marked is ever changed.",
  input: {
    payFrom: Schema.String.check(Schema.isNonEmpty({ message: "Name the account" })),
    keepInStep: Schema.Boolean
  },
  success: Schema.NullOr(Connection),
  error: Schema.Never
})

export const KeepBudgetInStep = Action.command("KeepBudgetInStep", {
  description:
    "Bring YNAB in step with the plan once, now, even if keeping it in step after each refresh is off: set Wish Farm targets and the wishes' scheduled transactions as the last refresh previewed. It runs in the background; GetBudgetConnection's lastSync says how it went.",
  input: { source: Source },
  success: Schema.Void,
  error: Schema.Never
})
