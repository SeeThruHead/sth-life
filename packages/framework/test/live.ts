import { makeAdapter } from "@livestore/adapter-node"
import { Events, State, createStore, makeSchema, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Schema } from "effect"
import { combined, on, reversing, rowsOf } from "../src/Reversal.ts"
import type { Ask } from "../src/Reversal.ts"

export const notes = State.SQLite.table({
  name: "notes",
  columns: { id: State.SQLite.text({ primaryKey: true }), text: State.SQLite.text() }
})

export const events = {
  noteAdded: Events.synced({ name: "v1.NoteAdded", schema: Schema.Struct({ id: Schema.String, text: Schema.String }) }),
  noteRemoved: Events.synced({ name: "v1.NoteRemoved", schema: Schema.Struct({ id: Schema.String }) })
}

const materializers = State.SQLite.materializers(events, {
  "v1.NoteAdded": ({ id, text }) => notes.insert({ id, text }).onConflict("id", "ignore"),
  "v1.NoteRemoved": ({ id }) => notes.delete().where({ id })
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

const Note = Schema.Struct({ id: Schema.String, text: Schema.String })
const noteRows = (ask: Ask, id: string) => rowsOf(Note)(ask, "SELECT id, text FROM notes WHERE id = $id", { id })

export const reverseNotes = combined(
  reversing([
    on(events.noteAdded, (ask, { id }) => (noteRows(ask, id).length === 0 ? [events.noteRemoved({ id })] : [])),
    on(events.noteRemoved, (ask, { id }) => noteRows(ask, id).map((note) => events.noteAdded(note)))
  ])
)
