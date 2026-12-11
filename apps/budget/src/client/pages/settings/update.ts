import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { KeysInput } from "@sth-life/framework/Keymap.ts"
import { ApiTokenName, ApiTokenNameInput } from "@sth-life/framework/identity/ApiToken.ts"
import { Look, Mode, Palette } from "@sth-life/framework/Appearance.ts"
import { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { ApiTokenId } from "../../../kernel/Ids.ts"
import { YnabTokenInput } from "../../../domains/ynab/Plan.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { BudgetName, BudgetNameInput } from "../../../domains/configuration/Budget.ts"

const tokenForm = Form.make({ tokenName: ApiTokenNameInput })

const ynabForm = Form.make({ ynabToken: YnabTokenInput })

const keysForm = Form.make({ keys: KeysInput })

const renameForm = Form.make({ budgetName: BudgetNameInput })

const freshForm = Form.make({ freshName: BudgetNameInput })

export const Model = Schema.Struct({
  tokenName: Form.Text,
  secret: Schema.Option(Schema.String),
  admin: AdminBackup.State,
  ynabToken: Form.Text,
  ynabWorking: Schema.Boolean,
  keysFor: Schema.NullOr(Schema.String),
  keys: Form.Text,
  budgetName: Form.Text,
  freshName: Form.Text,
  deleting: Schema.Boolean
})

export type Model = typeof Model.Type

export const initial: Model = {
  ...tokenForm.blank,
  ...ynabForm.blank,
  ...keysForm.blank,
  ...renameForm.blank,
  ...freshForm.blank,
  deleting: false,
  keysFor: null,
  secret: Option.none(),
  admin: AdminBackup.initial,
  ynabWorking: false
}

export const Message = defineMessageUnion({
  ChoseLook: { look: Look },
  ChosePalette: { palette: Palette },
  ChoseMode: { mode: Mode },
  ChoseHideFromAgents: { on: Schema.Boolean },
  ChoseDemoMode: { on: Schema.Boolean },
  ChoseEnteredCleared: { on: Schema.Boolean },
  ChangedTokenName: { name: Schema.String },
  LeftTokenName: {},
  CreatedToken: {},
  RevokedToken: { id: ApiTokenId },
  DismissedSecret: {},
  ReceivedSecret: { secret: Schema.String },
  PressedLogOut: {},
  Admin: { message: AdminBackup.Message },
  ChangedYnabToken: { token: Schema.String },
  LeftYnabToken: {},
  PressedConnectYnab: {},
  PressedStartCopy: {},
  PressedSyncNow: {},
  YnabSettled: {},
  ChoseTravelDay: { to: Day },
  EditedKeys: { id: Schema.String, keys: Schema.Array(Schema.String) },
  ChangedKeys: { text: Schema.String },
  LeftKeys: {},
  SavedKeys: {},
  CancelledKeys: {},
  ResetKeys: { id: Schema.String },
  ResetAllKeys: {},
  ChangedBudgetName: { text: Schema.String },
  LeftBudgetName: {},
  PressedRename: {},
  ChangedFreshName: { text: Schema.String },
  LeftFreshName: {},
  PressedFreshStart: {},
  PressedDelete: {},
  ConfirmedDelete: {},
  CancelledDelete: {}
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  UpdatePreferences: { patch: PreferencesPatch },
  ChoseDemoMode: { on: Schema.Boolean },
  SetEnteredCleared: { cleared: Schema.Boolean },
  CreateToken: { name: ApiTokenName },
  RevokeToken: { id: ApiTokenId },
  LogOut: {},
  Admin: { request: AdminBackup.Request },
  ConnectYnab: { token: Schema.String },
  StartYnabCopy: {},
  SyncFromYnab: {},
  TravelTo: { to: Day },
  RenameBudget: { name: BudgetName },
  CopyBudget: { name: BudgetName },
  DeleteBudget: {}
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

const connectYnab = (model: Model): Return => {
  const checked = ynabForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ ynabToken }) => ({
      model: { ...model, ...ynabForm.blank, ynabWorking: true },
      outMessage: OutMessage.ConnectYnab({ token: ynabToken })
    })
  })
}

const working = (model: Model, outMessage: OutMessage): Return => ({
  model: { ...model, ynabWorking: true },
  outMessage
})

const admin = (model: Model, message: AdminBackup.Message): Return => {
  const next = AdminBackup.update(model.admin, message)
  const changed = { ...model, admin: next.state }

  if (next.request === undefined) return { model: changed }

  return { model: changed, outMessage: OutMessage.Admin({ request: next.request }) }
}

const closedKeys = (model: Model): Model => ({ ...model, ...keysForm.blank, keysFor: null })

const savedKeys = (model: Model, preferences: Preferences): Return => {
  const id = model.keysFor

  if (id === null) return { model }
  const checked = keysForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ keys }) => patch(closedKeys(model), { keys: { ...preferences.keys, [id]: keys } })
  })
}

const withoutKeys = (keys: Preferences["keys"], id: string): Preferences["keys"] =>
  Object.fromEntries(Object.entries(keys).filter(([command]) => command !== id))

const renamed = (model: Model): Return => {
  const checked = renameForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ budgetName }) => ({
      model: { ...model, ...renameForm.blank },
      outMessage: OutMessage.RenameBudget({ name: budgetName })
    })
  })
}

const freshStart = (model: Model): Return => {
  const checked = freshForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ freshName }) => ({
      model: { ...model, ...freshForm.blank },
      outMessage: OutMessage.CopyBudget({ name: freshName })
    })
  })
}

export const update = (model: Model, message: Message, preferences: Preferences): Return =>
  Message.match<Return>(message, {
    ChoseLook: ({ look }) => patch(model, { appearance: { ...preferences.appearance, look } }),
    ChosePalette: ({ palette }) => patch(model, { appearance: { ...preferences.appearance, palette } }),
    ChoseMode: ({ mode }) => patch(model, { appearance: { ...preferences.appearance, mode } }),
    ChoseHideFromAgents: ({ on }) => patch(model, { hideFromAgents: on }),
    ChoseDemoMode: ({ on }) => ({ model, outMessage: OutMessage.ChoseDemoMode({ on }) }),
    ChoseEnteredCleared: ({ on }) => ({ model, outMessage: OutMessage.SetEnteredCleared({ cleared: on }) }),
    ChangedTokenName: ({ name }) => ({ model: tokenForm.edit(model, "tokenName", name) }),
    LeftTokenName: () => ({ model: tokenForm.leave(model, "tokenName") }),
    CreatedToken: () => createdToken(model),
    RevokedToken: ({ id }) => ({ model, outMessage: OutMessage.RevokeToken({ id }) }),
    DismissedSecret: () => ({ model: { ...model, secret: Option.none() } }),
    ReceivedSecret: ({ secret }) => ({ model: { ...model, secret: Option.some(secret) } }),
    PressedLogOut: () => ({ model, outMessage: OutMessage.LogOut() }),
    Admin: (got) => admin(model, got.message),
    ChangedYnabToken: ({ token }) => ({ model: ynabForm.edit(model, "ynabToken", token) }),
    LeftYnabToken: () => ({ model: ynabForm.leave(model, "ynabToken") }),
    PressedConnectYnab: () => connectYnab(model),
    PressedStartCopy: () => working(model, OutMessage.StartYnabCopy()),
    PressedSyncNow: () => working(model, OutMessage.SyncFromYnab()),
    YnabSettled: () => ({ model: { ...model, ynabWorking: false } }),
    ChoseTravelDay: ({ to }) => ({ model, outMessage: OutMessage.TravelTo({ to }) }),
    EditedKeys: ({ id, keys }) => ({ model: { ...model, keysFor: id, keys: Form.filled(keys.join(", ")) } }),
    ChangedKeys: ({ text }) => ({ model: keysForm.edit(model, "keys", text) }),
    LeftKeys: () => ({ model: keysForm.leave(model, "keys") }),
    SavedKeys: () => savedKeys(model, preferences),
    CancelledKeys: () => ({ model: closedKeys(model) }),
    ResetKeys: ({ id }) => patch(closedKeys(model), { keys: withoutKeys(preferences.keys, id) }),
    ResetAllKeys: () => patch(closedKeys(model), { keys: {} }),
    ChangedBudgetName: ({ text }) => ({ model: renameForm.edit(model, "budgetName", text) }),
    LeftBudgetName: () => ({ model: renameForm.leave(model, "budgetName") }),
    PressedRename: () => renamed(model),
    ChangedFreshName: ({ text }) => ({ model: freshForm.edit(model, "freshName", text) }),
    LeftFreshName: () => ({ model: freshForm.leave(model, "freshName") }),
    PressedFreshStart: () => freshStart(model),
    PressedDelete: () => ({ model: { ...model, deleting: true } }),
    ConfirmedDelete: () => ({ model: { ...model, deleting: false }, outMessage: OutMessage.DeleteBudget() }),
    CancelledDelete: () => ({ model: { ...model, deleting: false } })
  })
