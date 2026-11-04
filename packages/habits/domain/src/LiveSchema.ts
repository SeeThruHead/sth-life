import { State, makeSchema } from "@livestore/livestore"
import * as Catalogue from "./catalogue/Events.ts"
import * as Dashboards from "./dashboards/Events.ts"
import * as Tracking from "./tracking/Events.ts"

export const events = { ...Catalogue.events, ...Tracking.events, ...Dashboards.events }

export const schema = makeSchema({
  events,
  state: State.SQLite.makeState({
    tables: { ...Catalogue.tables, ...Tracking.tables, ...Dashboards.tables },
    materializers: { ...Catalogue.materializers, ...Tracking.materializers, ...Dashboards.materializers }
  })
})

export type LiveSchema = typeof schema
