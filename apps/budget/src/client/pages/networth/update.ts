import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"

export const Model = Schema.Struct({ selected: Schema.NullOr(Schema.Int), flipped: Schema.Boolean })

export type Model = typeof Model.Type

export const initial: Model = { selected: null, flipped: false }

export const Message = defineMessageUnion({
  Selected: { index: Schema.Int },
  Flipped: {}
})

export type Message = typeof Message.Type

export type Return = Update.Return<Model, Message>

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Selected: ({ index }) => ({ model: { ...model, selected: index } }),
    Flipped: () => ({ model: { ...model, flipped: !model.flipped } })
  })
