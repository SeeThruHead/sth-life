import { Schema } from "effect"

export const Connection = Schema.Struct({
  source: Schema.Literal("ynab"),
  planName: Schema.String,
  connectedAt: Schema.String
})
export type Connection = typeof Connection.Type
