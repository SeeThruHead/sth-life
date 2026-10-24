import { State, makeSchema } from "@livestore/livestore"
import * as Plan from "../domains/plan/Events.ts"

export const events = { ...Plan.events }

export const schema = makeSchema({
  events,
  state: State.SQLite.makeState({ tables: { ...Plan.tables }, materializers: { ...Plan.materializers } })
})

export type LiveSchema = typeof schema
