import { assert, describe, it } from "@effect/vitest"
import { HabitId } from "../../kernel/Ids.ts"
import { daysAgo, habitId, historyOf, today } from "./fixtures.testing.ts"
import * as History from "./History.ts"

describe("History", () => {
  it("looks up a habit's count on a day, zero when nothing was logged", () => {
    const history = historyOf([[1, 2]])

    assert.strictEqual(History.countOn(history, habitId, daysAgo(1)), 2)
    assert.strictEqual(History.countOn(history, habitId, today), 0)
    assert.strictEqual(History.countOn(history, HabitId.make("01900000-0000-7000-8000-a00000000002"), daysAgo(1)), 0)
  })

  it("knows the days each habit was deferred, none for a habit never deferred", () => {
    const other = HabitId.make("01900000-0000-7000-8000-a00000000002")
    const history = History.make({
      today,
      from: daysAgo(5),
      rows: [],
      deferrals: [
        { habitId, day: daysAgo(3) },
        { habitId, day: today }
      ]
    })

    assert.deepStrictEqual(History.deferredDays(history)(habitId), [daysAgo(3), today])
    assert.deepStrictEqual(History.deferredDays(history)(other), [])
    assert.deepStrictEqual(History.deferredDays(historyOf([]))(habitId), [])
  })

  it("lists every day it covers, oldest first, ending today", () => {
    assert.deepStrictEqual(History.days(historyOf([], daysAgo(2))), [daysAgo(2), daysAgo(1), today])
  })
})
