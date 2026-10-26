import { assert, describe, it } from "@effect/vitest"
import { actionsFor, labelOf } from "./rowActions.ts"
import type { RowState } from "./rowActions.ts"

const due: RowState = { avoid: false, count: false, done: false, deferred: false, value: 0, isToday: true }

const labels = (row: RowState) => actionsFor(row).map((action) => labelOf(action, row))

describe("row actions", () => {
  it("a habit due today can be put off, marked done or opened", () => {
    assert.deepStrictEqual(labels(due), ["Put off to later this week", "Mark done", "Open habit"])
  })

  it("once done it can be undone, and a deferred one can be taken back", () => {
    assert.deepStrictEqual(labels({ ...due, done: true, value: 1 }), ["Undo today's tap", "Open habit"])
    assert.deepStrictEqual(labels({ ...due, deferred: true }), ["Take back putting it off", "Mark done", "Open habit"])
  })

  it("a count habit adds and takes back one at a time", () => {
    assert.deepStrictEqual(labels({ ...due, count: true, value: 2 }), [
      "Put off to later this week",
      "Add one",
      "Take one back",
      "Open habit"
    ])
  })

  it("an earlier day can't be put off, and its undo names that day", () => {
    assert.deepStrictEqual(labels({ ...due, isToday: false, value: 1 }), [
      "Mark done",
      "Undo that day's tap",
      "Open habit"
    ])
  })

  it("an avoided habit records a slip, or takes one back", () => {
    assert.deepStrictEqual(labels({ ...due, avoid: true }), ["Record a slip", "Open habit"])
    assert.deepStrictEqual(labels({ ...due, avoid: true, value: 1 }), ["Take back the slip", "Open habit"])
  })
})
