import { State, makeSchema } from "@livestore/livestore"
import * as Configuration from "../domains/configuration/Events.ts"

export const events = { ...Configuration.events }

export const schema = makeSchema({
  events,
  state: State.SQLite.makeState({
    tables: { ...Configuration.tables },
    materializers: { ...Configuration.materializers }
  })
})

export type LiveSchema = typeof schema
