import { State, makeSchema } from "@livestore/livestore"

export const events = {}

export const schema = makeSchema({
  events,
  state: State.SQLite.makeState({ tables: {}, materializers: {} })
})

export type LiveSchema = typeof schema
