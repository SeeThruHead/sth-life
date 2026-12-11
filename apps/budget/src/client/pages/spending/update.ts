import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"

export const View = Schema.Literals(["donut", "bars"])

export const Model = Schema.Struct({ group: Schema.NullOr(Schema.String), view: View })

export type Model = typeof Model.Type

export const initial: Model = { group: null, view: "donut" }

export const Message = defineMessageUnion({
  Opened: { key: Schema.String },
  WentBack: {},
  Showed: { view: View }
})

export type Message = typeof Message.Type

export type Return = Update.Return<Model, Message>

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Opened: ({ key }) => ({ model: { ...model, group: key } }),
    WentBack: () => ({ model: { ...model, group: null } }),
    Showed: ({ view }) => ({ model: { ...model, view } })
  })
