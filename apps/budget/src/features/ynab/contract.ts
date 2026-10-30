import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { Month } from "../../kernel/Month.ts"
import { BudgetExists } from "../../domains/configuration/Budget.ts"
import { CopyStarted, CopyState, NoCopy } from "../../domains/ynab/Plan.ts"
import { YnabUnavailable } from "../../domains/ynab/Ynab.ts"

export const YnabCopy = Schema.Struct({
  connected: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
  copy: Schema.NullOr(CopyState)
})
export type YnabCopy = typeof YnabCopy.Type

export const GetYnabCopy = Action.query("GetYnabCopy", {
  description:
    "Whether YNAB is connected (the plan's name, or the problem reaching it), and the YNAB copy: the month it started, when it last synced, its last error, and the audit of the month it compared: every account balance, category (assigned, activity, available) and Ready to Assign that differs between YNAB and Budget, in milliunits. differences: false leaves the audit's list out.",
  input: { differences: Schema.optionalKey(Schema.Boolean) },
  success: YnabCopy,
  error: Schema.Never
})

export const ConnectYnab = Action.command("ConnectYnab", {
  description:
    "Connect YNAB with a personal access token from YNAB's developer settings. Someone who signs in with Pocket ID and connected YNAB in Wish Farm is connected here already.",
  input: { token: Schema.String.check(Schema.isNonEmpty({ message: "Paste the token" })) },
  success: Schema.Struct({ planName: Schema.String }),
  error: YnabUnavailable
})

export const StartYnabCopy = Action.command("StartYnabCopy", {
  description:
    "Start a budget that copies YNAB from the first day of start (YYYY-MM): each account opens at its balance the day before, each category with what YNAB carries into start, then every transaction from start on, every month's assignments and the scheduled transactions are copied, and the copy syncs every hour. Only for someone with no budget yet.",
  input: { start: Month },
  success: Schema.Void,
  error: Schema.Union([YnabUnavailable, BudgetExists, CopyStarted])
})

export const SyncFromYnab = Action.command("SyncFromYnab", {
  description:
    "Sync the YNAB copy now instead of waiting for the hourly sync, and audit it again unless audit is false. Answers once the copy matches YNAB.",
  input: { audit: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Void,
  error: Schema.Union([NoCopy, YnabUnavailable])
})

export const YnabApi = RpcGroup.make(GetYnabCopy.rpc, ConnectYnab.rpc, StartYnabCopy.rpc, SyncFromYnab.rpc)

export const YnabTools = Toolkit.make(GetYnabCopy.tool, ConnectYnab.tool, StartYnabCopy.tool, SyncFromYnab.tool)
