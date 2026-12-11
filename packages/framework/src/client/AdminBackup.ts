import { Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"

export const Summary = Schema.Struct({ tables: Schema.Int, rows: Schema.Int })

export type Summary = typeof Summary.Type

export const State = Schema.Union([
  Schema.TaggedStruct("Hidden", {}),
  Schema.TaggedStruct("Idle", {}),
  Schema.TaggedStruct("Preparing", {}),
  Schema.TaggedStruct("Ready", { href: Schema.String, fileName: Schema.String }),
  Schema.TaggedStruct("Checking", {}),
  Schema.TaggedStruct("Confirming", { file: Schema.String, summary: Summary }),
  Schema.TaggedStruct("Restoring", {}),
  Schema.TaggedStruct("Restored", {}),
  Schema.TaggedStruct("Failed", { reason: Schema.String })
])

export type State = typeof State.Type

export const initial: State = { _tag: "Hidden" }

export const Message = defineMessageUnion({
  GotStatus: { admin: Schema.Boolean },
  PressedBackUp: {},
  GotBackup: { href: Schema.String, fileName: Schema.String },
  PressedRestore: {},
  GotFile: { file: Schema.String, summary: Summary },
  ConfirmedRestore: {},
  CancelledRestore: {},
  Restored: {},
  Failed: { reason: Schema.String }
})

export type Message = typeof Message.Type

export const Request = defineMessageUnion({
  BackUp: {},
  Choose: {},
  Restore: { file: Schema.String }
})

export type Request = typeof Request.Type

export type Return = { readonly state: State; readonly request?: Request }

const confirmed = (state: State): Return =>
  state._tag === "Confirming"
    ? { state: { _tag: "Restoring" }, request: Request.Restore({ file: state.file }) }
    : { state }

export const update = (state: State, message: Message): Return =>
  Message.match<Return>(message, {
    GotStatus: ({ admin }) => ({ state: admin ? { _tag: "Idle" } : { _tag: "Hidden" } }),
    PressedBackUp: () => ({ state: { _tag: "Preparing" }, request: Request.BackUp() }),
    GotBackup: ({ href, fileName }) => ({ state: { _tag: "Ready", href, fileName } }),
    PressedRestore: () => ({ state: { _tag: "Checking" }, request: Request.Choose() }),
    GotFile: ({ file, summary }) => ({ state: { _tag: "Confirming", file, summary } }),
    ConfirmedRestore: () => confirmed(state),
    CancelledRestore: () => ({ state: { _tag: "Idle" } }),
    Restored: () => ({ state: { _tag: "Restored" } }),
    Failed: ({ reason }) => ({ state: { _tag: "Failed", reason } })
  })

export const fileName = (app: string) => `${app}-backup.json`

export const hrefOf = (file: string) => `data:application/json;charset=utf-8,${encodeURIComponent(file)}`
