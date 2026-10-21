import { makeAdapter } from "@livestore/adapter-node"
import { Events, State, createStore, makeSchema, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Schema } from "effect"

export const notes = State.SQLite.table({
  name: "notes",
  columns: { id: State.SQLite.text({ primaryKey: true }), text: State.SQLite.text() }
})

export const events = {
  noteAdded: Events.synced({ name: "v1.NoteAdded", schema: Schema.Struct({ id: Schema.String, text: Schema.String }) })
}

const materializers = State.SQLite.materializers(events, {
  "v1.NoteAdded": ({ id, text }) => notes.insert({ id, text })
})

export const schema: LiveStoreSchema = makeSchema({
  events,
  state: State.SQLite.makeState({ tables: { notes }, materializers })
})

export const freshStore = createStore({
  schema,
  storeId: "test",
  disableDevtools: true,
  adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "test" })
}).pipe(provideOtel({}), Effect.orDie)
