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

const tokenForm = Form.make({ tokenName: ApiTokenNameInput })

export const Model = Schema.Struct({
  tokenName: Form.Text,
  secret: Schema.Option(Schema.String),
  admin: AdminBackup.State
})
export type Model = typeof Model.Type

export const initial: Model = {
  ...tokenForm.blank,
  secret: Option.none(),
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
  Admin: { message: AdminBackup.Message }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  UpdatePreferences: { patch: PreferencesPatch },
  ChoseDemoMode: { on: Schema.Boolean },
  CreateToken: { name: ApiTokenName },
  RevokeToken: { id: ApiTokenId },
  LogOut: {},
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
    Admin: (got) => admin(model, got.message)
  })
