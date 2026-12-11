import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { ApiTokenName, ApiTokenNameInput } from "@sth-life/framework/identity/ApiToken.ts"
import { Look, Mode, Palette } from "@sth-life/framework/Appearance.ts"
import { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { ApiTokenId } from "../../../kernel/Ids.ts"
import { BudgetTokenInput } from "../../../domains/budget/Token.ts"
import type { Refreshed, TargetProposals } from "../../../features/budget/contract.ts"
import { money, shortDay } from "../../lib/format.ts"
import { Allocation } from "../../../domains/plan/Allocation.ts"

const tokenForm = Form.make({ tokenName: ApiTokenNameInput })

const budgetForm = Form.make({ budgetToken: BudgetTokenInput })

export const Model = Schema.Struct({
  tokenName: Form.Text,
  secret: Schema.Option(Schema.String),
  budgetToken: Form.Text,
  budgetReport: Schema.Option(Schema.String),
  budgetTargets: Schema.Array(Schema.String),
  admin: AdminBackup.State
})

export type Model = typeof Model.Type

export const initial: Model = {
  ...tokenForm.blank,
  secret: Option.none(),
  ...budgetForm.blank,
  budgetReport: Option.none(),
  budgetTargets: [],
  admin: AdminBackup.initial
}

export const Message = defineMessageUnion({
  ChoseLook: { look: Look },
  ChosePalette: { palette: Palette },
  ChoseMode: { mode: Mode },
  ChoseHideFromAgents: { on: Schema.Boolean },
  ChoseDemoMode: { on: Schema.Boolean },
  ChangedTokenName: { name: Schema.String },
  LeftTokenName: {},
  CreatedToken: {},
  RevokedToken: { id: ApiTokenId },
  DismissedSecret: {},
  ReceivedSecret: { secret: Schema.String },
  PressedLogOut: {},
  ChangedBudgetToken: { token: Schema.String },
  LeftBudgetToken: {},
  PressedConnectBudget: {},
  PressedRefreshBudget: {},
  PressedDisconnectBudget: {},
  ReceivedBudgetReport: { text: Schema.String, targets: Schema.Array(Schema.String) },
  ChoseAllocation: { allocation: Allocation },
  Admin: { message: AdminBackup.Message }
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  UpdatePreferences: { patch: PreferencesPatch },
  ChoseDemoMode: { on: Schema.Boolean },
  CreateToken: { name: ApiTokenName },
  RevokeToken: { id: ApiTokenId },
  LogOut: {},
  ConnectBudget: { token: Schema.String },
  RefreshBudget: {},
  DisconnectBudget: {},
  SetAllocation: { allocation: Allocation },
  Admin: { request: AdminBackup.Request }
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const patch = (model: Model, change: PreferencesPatch): Return => ({
  model,
  outMessage: OutMessage.UpdatePreferences({ patch: change })
})

const createdToken = (model: Model): Return => {
  const checked = tokenForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ tokenName }) => ({
      model: { ...model, ...tokenForm.blank },
      outMessage: OutMessage.CreateToken({ name: tokenName })
    })
  })
}

const connectedBudget = (model: Model): Return => {
  const checked = budgetForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ budgetToken }) => ({
      model: { ...model, ...budgetForm.blank },
      outMessage: OutMessage.ConnectBudget({ token: budgetToken })
    })
  })
}

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

type Target = TargetProposals["changes"][number]["now"]

const targetText = (target: NonNullable<Target>): string =>
  target.by === null ? money(target.amount) : `${money(target.amount)} by ${shortDay(target.by, target.by)}`

const changeLine = (change: TargetProposals["changes"][number]): string => {
  if (change.want === null)
    return `${change.name}: clear its target${change.now === null ? "" : ` of ${targetText(change.now)}`}`
  const now = change.now === null ? "it has none" : `it has ${targetText(change.now)}`

  return `${change.name}: set its target to ${targetText(change.want)} (${now})`
}

export const targetLinesOf = (refreshed: Refreshed): ReadonlyArray<string> => {
  if (refreshed.targets === undefined) return []
  const { changes, missing, extra } = refreshed.targets

  return [
    ...changes.map(changeLine),
    ...(missing.length === 0 ? [] : [`No Wish Farm category yet for ${missing.join(", ")}`]),
    ...(extra.length === 0 ? [] : [`In Wish Farm but not in the plan: ${extra.join(", ")}`])
  ]
}

export const reportOf = (refreshed: Refreshed): string => {
  if (!refreshed.connected) return "No budget is connected."
  const pulled = `Pulled ${plural(refreshed.incomes, "income")} and ${plural(refreshed.expenses, "expense")} from YNAB`
  const removed = refreshed.removed === 0 ? "" : `, removed ${refreshed.removed} that are gone`
  const skipped = refreshed.skipped.length === 0 ? "" : `, and skipped ${refreshed.skipped.join(", ")}`

  return `${pulled}${removed}${skipped}.`
}

const admin = (model: Model, message: AdminBackup.Message): Return => {
  const next = AdminBackup.update(model.admin, message)
  const changed = { ...model, admin: next.state }

  if (next.request === undefined) return { model: changed }

  return { model: changed, outMessage: OutMessage.Admin({ request: next.request }) }
}

export const update = (model: Model, message: Message, preferences: Preferences): Return =>
  Message.match<Return>(message, {
    ChoseLook: ({ look }) => patch(model, { appearance: { ...preferences.appearance, look } }),
    ChosePalette: ({ palette }) => patch(model, { appearance: { ...preferences.appearance, palette } }),
    ChoseMode: ({ mode }) => patch(model, { appearance: { ...preferences.appearance, mode } }),
    ChoseHideFromAgents: ({ on }) => patch(model, { hideFromAgents: on }),
    ChoseDemoMode: ({ on }) => ({ model, outMessage: OutMessage.ChoseDemoMode({ on }) }),
    ChangedTokenName: ({ name }) => ({ model: tokenForm.edit(model, "tokenName", name) }),
    LeftTokenName: () => ({ model: tokenForm.leave(model, "tokenName") }),
    CreatedToken: () => createdToken(model),
    RevokedToken: ({ id }) => ({ model, outMessage: OutMessage.RevokeToken({ id }) }),
    DismissedSecret: () => ({ model: { ...model, secret: Option.none() } }),
    ReceivedSecret: ({ secret }) => ({ model: { ...model, secret: Option.some(secret) } }),
    PressedLogOut: () => ({ model, outMessage: OutMessage.LogOut() }),
    ChangedBudgetToken: ({ token }) => ({ model: budgetForm.edit(model, "budgetToken", token) }),
    LeftBudgetToken: () => ({ model: budgetForm.leave(model, "budgetToken") }),
    PressedConnectBudget: () => connectedBudget(model),
    PressedRefreshBudget: () => ({ model, outMessage: OutMessage.RefreshBudget() }),
    PressedDisconnectBudget: () => ({ model, outMessage: OutMessage.DisconnectBudget() }),
    ReceivedBudgetReport: ({ text, targets }) => ({
      model: { ...model, budgetReport: Option.some(text), budgetTargets: targets }
    }),
    ChoseAllocation: ({ allocation }) => ({ model, outMessage: OutMessage.SetAllocation({ allocation }) }),
    Admin: (got) => admin(model, got.message)
  })
