import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { events, freshStore, reverseNotes } from "../../../test/live.ts"
import { commit, read } from "../../Live.ts"
import { History } from "./History.ts"

const notes = (store: Effect.Success<typeof freshStore>) =>
  Effect.map(
    read(store, "SELECT id FROM notes ORDER BY id", {}, Schema.Array(Schema.Struct({ id: Schema.String }))),
    (rows) => rows.map((row) => row.id)
  )

describe("History", () => {
  it.effect("every recorded change undoes back to the start and redoes forward again, as far as it goes", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const history = yield* History
      const fresh = yield* history.standing

      yield* history.record(commit(store, events.noteAdded({ id: "a", text: "first" })))
      yield* history.record(commit(store, events.noteAdded({ id: "b", text: "second" })))
      yield* history.record(commit(store, events.noteAdded({ id: "a", text: "repeated" })))
      yield* history.record(commit(store, events.noteRemoved({ id: "a" })))
      const done = yield* notes(store)

      yield* history.undo
      yield* history.undo
      const between = yield* history.standing
      yield* history.undo
      yield* history.undo
      const undone = yield* notes(store)
      const atStart = yield* history.standing

      yield* history.redo
      yield* history.redo
      yield* history.redo

      assert.deepStrictEqual(fresh, { canUndo: false, canRedo: false })
      assert.deepStrictEqual(done, ["b"])
      assert.deepStrictEqual(between, { canUndo: true, canRedo: true })
      assert.deepStrictEqual(undone, [])
      assert.deepStrictEqual(atStart, { canUndo: false, canRedo: true })
      const remaining = yield* notes(store)
      assert.deepStrictEqual(remaining, ["b"])
      const standing = yield* history.standing
      assert.deepStrictEqual(standing, { canUndo: true, canRedo: false })
    }).pipe(Effect.provide(History.layer(reverseNotes)), Effect.scoped)
  )

  it.effect("a new change after undoing drops what could have been redone", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const history = yield* History

      yield* history.record(commit(store, events.noteAdded({ id: "a", text: "first" })))
      yield* history.undo
      yield* history.record(commit(store, events.noteAdded({ id: "b", text: "second" })))
      yield* history.redo

      const remaining = yield* notes(store)
      assert.deepStrictEqual(remaining, ["b"])
      const standing = yield* history.standing
      assert.deepStrictEqual(standing, { canUndo: true, canRedo: false })
    }).pipe(Effect.provide(History.layer(reverseNotes)), Effect.scoped)
  )
})
