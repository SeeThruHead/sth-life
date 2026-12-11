import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"

export const Connection = Schema.Struct({
  source: Schema.Literal("ynab"),
  planName: Private.name(Schema.String),
  connectedAt: Schema.String,
  keepInStep: Schema.Boolean,
  lastSync: Schema.NullOr(Schema.String)
})

export type Connection = typeof Connection.Type
