import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Schema } from "effect"
import { events, freshStore, reverseNotes } from "../test/live.ts"
import { afterSuccess, commit, read, reversed, reversible } from "./Live.ts"

const notes = (store: Effect.Success<typeof freshStore>) =>
  read(store, "SELECT id FROM notes ORDER BY id", {}, Schema.Array(Schema.Struct({ id: Schema.String })))

const nothingThere = () => []

describe("Live", () => {
  it.effect("a query that fails, or rows that don't match the schema, are LiveErrors", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      const missing = yield* read(store, "SELECT * FROM nowhere", {}, Schema.Array(Schema.Struct({}))).pipe(Effect.flip)

      const mismatched = yield* read(
        store,
        "SELECT 1 AS n",
        {},
        Schema.Array(Schema.Struct({ n: Schema.String }))
      ).pipe(Effect.flip)

      assert.strictEqual(missing._tag, "LiveError")
      assert.strictEqual(mismatched._tag, "LiveError")
    }).pipe(Effect.scoped)
  )

  it.effect(
    "a handler reports done only once its events have reached the store's leader, so a reload can't lose them",
    () =>
      Effect.gen(function* () {
        const store = yield* freshStore

        yield* afterSuccess(commit(store, events.noteAdded({ id: "n1", text: "hello" })))

        assert.isTrue(store.syncStatus().isSynced)
      }).pipe(Effect.scoped)
  )

  it.effect("a commit outside a handler, recorded for undo or not, also returns only once it reached the leader", () =>
    Effect.gen(function* () {
      const plain = yield* freshStore
      const recorded = yield* freshStore

      yield* commit(plain, events.noteAdded({ id: "n1", text: "hello" }))
      yield* reversible(reverseNotes, commit(recorded, events.noteAdded({ id: "n2", text: "hi" })))

      assert.isTrue(plain.syncStatus().isSynced)
      assert.isTrue(recorded.syncStatus().isSynced)
    }).pipe(Effect.scoped)
  )

  it.effect("inside a handler, events wait until it succeeds, and a failed one commits nothing", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const event = events.noteAdded({ id: "n1", text: "hello" })

      const failed = yield* afterSuccess(Effect.andThen(commit(store, event), Effect.fail("refused"))).pipe(Effect.exit)
      const before = yield* notes(store)
      const waited = yield* afterSuccess(Effect.andThen(commit(store, event), notes(store)))

      assert.isTrue(Exit.isFailure(failed))
      assert.lengthOf(before, 0)
      assert.lengthOf(waited, 0)
      const stored = yield* notes(store)
      assert.lengthOf(stored, 1)
    }).pipe(Effect.scoped)
  )

  it.effect("a reversible change records what puts each event back, newest first, and reversing records the redo", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      yield* commit(store, events.noteAdded({ id: "kept", text: "already" }))

      const done = yield* reversible(
        reverseNotes,
        Effect.andThen(
          commit(store, events.noteAdded({ id: "n1", text: "one" }), events.noteAdded({ id: "kept", text: "again" })),
          commit(store, events.noteRemoved({ id: "kept" }))
        )
      )

      const afterDoing = yield* notes(store)
      const redo = yield* reversed(reverseNotes, done.reversals)
      const afterUndoing = yield* notes(store)
      yield* reversed(reverseNotes, redo)

      assert.deepStrictEqual(
        done.reversals.map((reversal) => reversal.events.map((event) => event.name)),
        [["v1.NoteAdded"], ["v1.NoteRemoved"]]
      )
      assert.deepStrictEqual(afterDoing, [{ id: "n1" }])
      assert.deepStrictEqual(afterUndoing, [{ id: "kept" }])
      const stored = yield* notes(store)
      assert.deepStrictEqual(stored, [{ id: "n1" }])
    }).pipe(Effect.scoped)
  )

  it("an event whose details don't read, or that no reverser knows, reverses to nothing", () => {
    assert.deepStrictEqual(reverseNotes(nothingThere, { name: "v1.NoteAdded", args: { id: 7 } }), [])
    assert.deepStrictEqual(reverseNotes(nothingThere, { name: "v1.Unknown", args: {} }), [])
  })

  it.effect("a change whose events reverse to nothing leaves nothing to undo", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      yield* commit(store, events.noteAdded({ id: "n1", text: "one" }))

      const done = yield* reversible(reverseNotes, commit(store, events.noteAdded({ id: "n1", text: "same" })))

      assert.deepStrictEqual(done.reversals, [])
    }).pipe(Effect.scoped)
  )

  it.effect("a reversible commit to a store that has shut down is a LiveError", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      yield* store.shutdown()

      const refused = yield* reversible(reverseNotes, commit(store, events.noteRemoved({ id: "n1" }))).pipe(Effect.flip)

      assert.strictEqual(refused._tag, "LiveError")
    }).pipe(Effect.scoped)
  )

  it.effect("a commit to a store that has shut down is a LiveError", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      yield* store.shutdown()

      const refused = yield* commit(store, events.noteAdded({ id: "n2", text: "late" })).pipe(Effect.flip)

      assert.strictEqual(refused._tag, "LiveError")
    }).pipe(Effect.scoped)
  )
})
