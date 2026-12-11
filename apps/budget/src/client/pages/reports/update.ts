import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"

export const Model = Schema.Struct({ collapsed: Schema.Array(Schema.String) })

export type Model = typeof Model.Type

export const initial: Model = { collapsed: [] }

export const Message = defineMessageUnion({
  Toggled: { key: Schema.String },
  ExpandedAll: {},
  CollapsedAll: { keys: Schema.Array(Schema.String) }
})

export type Message = typeof Message.Type

export type Return = Update.Return<Model, Message>

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Toggled: ({ key }) => ({
      model: {
        collapsed: model.collapsed.includes(key)
          ? model.collapsed.filter((entry) => entry !== key)
          : [...model.collapsed, key]
      }
    }),
    ExpandedAll: () => ({ model: { collapsed: [] } }),
    CollapsedAll: ({ keys }) => ({ model: { collapsed: keys } })
  })
