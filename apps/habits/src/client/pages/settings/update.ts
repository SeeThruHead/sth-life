import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { ApiTokenName, ApiTokenNameInput } from "@sth-life/framework/identity/ApiToken.ts"
import {
  Look,
  MinuteOfDay,
  Mode,
  Palette,
  Percent,
  PreferencesPatch,
  ReminderSlot
} from "@sth-life/habits-domain/settings/Preferences.ts"
import type { Preferences } from "@sth-life/habits-domain/settings/Preferences.ts"
import { DayCutoffHour } from "@sth-life/kernel/Day.ts"
import { PushState } from "../../api/BrowserPush.ts"
import { ApiTokenId } from "@sth-life/habits-domain/Ids.ts"

const tokenForm = Form.make({ tokenName: ApiTokenNameInput })

export const BackupSummary = Schema.Struct({
  categories: Schema.Int,
  habits: Schema.Int,
  entries: Schema.Int,
  boards: Schema.Int
})

export type BackupSummary = typeof BackupSummary.Type

export const BackupState = Schema.Union([
  Schema.TaggedStruct("Idle", {}),
  Schema.TaggedStruct("Preparing", {}),
  Schema.TaggedStruct("Ready", { href: Schema.String, fileName: Schema.String }),
  Schema.TaggedStruct("Checking", {}),
  Schema.TaggedStruct("Confirming", { file: Schema.String, summary: BackupSummary }),
  Schema.TaggedStruct("Restoring", {}),
  Schema.TaggedStruct("Restored", { summary: BackupSummary }),
  Schema.TaggedStruct("Failed", { reason: Schema.String })
])

export type BackupState = typeof BackupState.Type

export const Model = Schema.Struct({
  tokenName: Form.Text,
  secret: Schema.Option(Schema.String),
  push: PushState,
  pushKey: Schema.NullOr(Schema.String),
  pushNote: Schema.Option(Schema.String),
  backup: BackupState,
  admin: AdminBackup.State
})

export type Model = typeof Model.Type

export const initial: Model = {
  ...tokenForm.blank,
  secret: Option.none(),
  push: "checking",
  pushKey: null,
  pushNote: Option.none(),
  backup: { _tag: "Idle" },
  admin: AdminBackup.initial
}

export const Message = defineMessageUnion({
  ChoseLook: { look: Look },
  ChosePalette: { palette: Palette },
  ChoseMode: { mode: Mode },
  SteppedCutoff: { by: Schema.Int },
  ToggledAway: {},
  SteppedAwayShare: { by: Schema.Int },
  ToggledReminder: { slot: ReminderSlot },
  SteppedReminder: { slot: ReminderSlot, by: Schema.Int },
  ChangedTokenName: { name: Schema.String },
  LeftTokenName: {},
  CreatedToken: {},
  RevokedToken: { id: ApiTokenId },
  DismissedSecret: {},
  ReceivedSecret: { secret: Schema.String },
  PressedLogOut: {},
  PressedEnablePush: {},
  PressedDisablePush: {},
  PressedTestPush: {},
  GotPushCheck: { state: PushState, key: Schema.String },
  GotPushState: { state: PushState, note: Schema.Option(Schema.String) },
  GotPushNote: { note: Schema.String },
  PressedExport: {},
  GotExport: { href: Schema.String, fileName: Schema.String },
  PressedRestore: {},
  GotBackup: { file: Schema.String, summary: BackupSummary },
  ConfirmedRestore: {},
  CancelledRestore: {},
  Restored: { summary: BackupSummary },
  BackupFailed: { reason: Schema.String },
  Admin: { message: AdminBackup.Message }
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  UpdatePreferences: { patch: PreferencesPatch },
  CreateToken: { name: ApiTokenName },
  RevokeToken: { id: ApiTokenId },
  LogOut: {},
  EnablePush: { key: Schema.String },
  DisablePush: {},
  SendTestPush: {},
  ExportBackup: {},
  ChooseBackup: {},
  RestoreBackup: { file: Schema.String },
  Admin: { request: AdminBackup.Request }
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const patch = (model: Model, change: PreferencesPatch): Return => ({
  model,
  outMessage: OutMessage.UpdatePreferences({ patch: change })
})

const reminders = (
  preferences: Preferences,
  slot: ReminderSlot,
  change: (reminder: Preferences["reminders"][number]) => Preferences["reminders"][number]
) => preferences.reminders.map((reminder) => (reminder.slot === slot ? change(reminder) : reminder))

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

const enablePush = (model: Model): Return =>
  model.pushKey === null
    ? { model: { ...model, pushNote: Option.some("Still checking this device. Try again in a moment.") } }
    : {
        model: { ...model, push: "checking", pushNote: Option.none() },
        outMessage: OutMessage.EnablePush({ key: model.pushKey })
      }

const backupIs = (model: Model, backup: BackupState): Model => ({ ...model, backup })

const confirmed = (model: Model): Return =>
  model.backup._tag === "Confirming"
    ? {
        model: backupIs(model, { _tag: "Restoring" }),
        outMessage: OutMessage.RestoreBackup({ file: model.backup.file })
      }
    : { model }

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
    SteppedCutoff: ({ by }) =>
      patch(model, { dayCutoffHour: DayCutoffHour.make(clamp(preferences.dayCutoffHour + by, 0, 6)) }),
    ToggledAway: () => patch(model, { away: !preferences.away }),
    SteppedAwayShare: ({ by }) => patch(model, { awayShare: Percent.make(clamp(preferences.awayShare + by, 0, 100)) }),
    ToggledReminder: ({ slot }) =>
      patch(model, { reminders: reminders(preferences, slot, (reminder) => ({ ...reminder, on: !reminder.on })) }),
    SteppedReminder: ({ slot, by }) =>
      patch(model, {
        reminders: reminders(preferences, slot, (reminder) => ({
          ...reminder,
          minute: MinuteOfDay.make(clamp(reminder.minute + by, 300, 1380))
        }))
      }),
    ChangedTokenName: ({ name }) => ({ model: tokenForm.edit(model, "tokenName", name) }),
    LeftTokenName: () => ({ model: tokenForm.leave(model, "tokenName") }),
    CreatedToken: () => createdToken(model),
    RevokedToken: ({ id }) => ({ model, outMessage: OutMessage.RevokeToken({ id }) }),
    DismissedSecret: () => ({ model: { ...model, secret: Option.none() } }),
    ReceivedSecret: ({ secret }) => ({ model: { ...model, secret: Option.some(secret) } }),
    PressedLogOut: () => ({ model, outMessage: OutMessage.LogOut() }),
    PressedEnablePush: () => enablePush(model),
    PressedDisablePush: () => ({
      model: { ...model, push: "checking", pushNote: Option.none() },
      outMessage: OutMessage.DisablePush()
    }),
    PressedTestPush: () => ({
      model: { ...model, pushNote: Option.some("Sending…") },
      outMessage: OutMessage.SendTestPush()
    }),
    GotPushCheck: ({ state, key }) => ({ model: { ...model, push: state, pushKey: key } }),
    GotPushState: ({ state, note }) => ({ model: { ...model, push: state, pushNote: note } }),
    GotPushNote: ({ note }) => ({ model: { ...model, pushNote: Option.some(note) } }),
    PressedExport: () => ({ model: backupIs(model, { _tag: "Preparing" }), outMessage: OutMessage.ExportBackup() }),
    GotExport: ({ href, fileName }) => ({ model: backupIs(model, { _tag: "Ready", href, fileName }) }),
    PressedRestore: () => ({ model: backupIs(model, { _tag: "Checking" }), outMessage: OutMessage.ChooseBackup() }),
    GotBackup: ({ file, summary }) => ({ model: backupIs(model, { _tag: "Confirming", file, summary }) }),
    ConfirmedRestore: () => confirmed(model),
    CancelledRestore: () => ({ model: backupIs(model, { _tag: "Idle" }) }),
    Restored: ({ summary }) => ({ model: backupIs(model, { _tag: "Restored", summary }) }),
    BackupFailed: ({ reason }) => ({ model: backupIs(model, { _tag: "Failed", reason }) }),
    Admin: (got) => admin(model, got.message)
  })
