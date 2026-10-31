import { assert } from "@effect/vitest"
import { Effect } from "effect"
import { commit, reversed, reversible } from "@sth-life/framework/Live.ts"
import type { Event, Reverse } from "@sth-life/framework/Reversal.ts"
import { freshStore, meaning } from "./live.ts"

const commitAll = (store: Effect.Success<typeof freshStore>, setup: ReadonlyArray<Event>) =>
  setup.length === 0 ? Effect.void : commit(store, ...setup)

export const roundTrip = (reverse: Reverse) =>
  Effect.fnUntraced(function* (setup: ReadonlyArray<Event>, change: ReadonlyArray<Event>) {
    const store = yield* freshStore
    yield* commitAll(store, setup)
    const before = meaning(store)
    const done = yield* reversible(reverse, commit(store, ...change))
    const after = meaning(store)
    const redo = yield* reversed(reverse, done.reversals)
    const undone = meaning(store)
    yield* reversed(reverse, redo)

    assert.notDeepEqual(after, before)
    assert.deepStrictEqual(undone, before)
    assert.deepStrictEqual(meaning(store), after)
  })

export const nothingToUndo = (reverse: Reverse) =>
  Effect.fnUntraced(function* (setup: ReadonlyArray<Event>, change: ReadonlyArray<Event>) {
    const store = yield* freshStore
    yield* commitAll(store, setup)
    const done = yield* reversible(reverse, commit(store, ...change))

    assert.deepStrictEqual(done.reversals, [])
  })
