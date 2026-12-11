import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"

export const Option = Schema.Literals(["combine", "steps", "trend"])

export type Option = typeof Option.Type

export const Model = Schema.Struct({
  hidden: Schema.Array(Schema.String),
  on: Schema.Array(Option),
  selected: Schema.NullOr(Schema.Int)
})

export type Model = typeof Model.Type

export const initial: Model = { hidden: [], on: [], selected: null }

export const Message = defineMessageUnion({
  ToggledAccount: { key: Schema.String },
  ToggledOption: { option: Option },
  Selected: { index: Schema.Int }
})

export type Message = typeof Message.Type

export type Return = Update.Return<Model, Message>

const flipped = <A>(list: ReadonlyArray<A>, item: A): ReadonlyArray<A> =>
  list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    ToggledAccount: ({ key }) => ({ model: { ...model, hidden: flipped(model.hidden, key) } }),
    ToggledOption: ({ option }) => ({ model: { ...model, on: flipped(model.on, option) } }),
    Selected: ({ index }) => ({ model: { ...model, selected: index } })
  })
