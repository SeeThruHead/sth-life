import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { daily, habitId, historyAt } from "./fixtures.testing.ts"
import { lastClosedWeek, scoredHabits, weekDays, weekScore } from "./WeekScore.ts"

const day = Day.make
const week = day("2026-10-11")
const monday = day("2026-10-19")

describe("a habit's week", () => {
  it("a week closes on the Monday after it ends, so a Saturday logged on Sunday still counts", () => {
    assert.strictEqual(lastClosedWeek(day("2026-10-18")), day("2026-10-04"))
    assert.strictEqual(lastClosedWeek(monday), week)
    assert.strictEqual(lastClosedWeek(day("2026-10-24")), week)
    assert.deepStrictEqual(
      [...weekDays(week)],
      ["11", "12", "13", "14", "15", "16", "17"].map((each) => day(`2026-10-${each}`))
    )
  })

  it("scores 1 when every asked-for day was done, less for a missed one, and nothing before it was tracked", () => {
    const allDone = historyAt(
      monday,
      weekDays(week).map((each) => [each, 1] as const)
    )

    const oneMissed = historyAt(
      monday,
      weekDays(week)
        .slice(1)
        .map((each) => [each, 1] as const)
    )

    assert.strictEqual(weekScore({ ...daily, makeUp: false }, allDone, week), 1)
    assert.isBelow(weekScore({ ...daily, makeUp: false }, oneMissed, week) ?? 1, 1)
    assert.isNull(weekScore({ ...daily, trackedSince: day("2026-10-20") }, allDone, week))
  })

  it("a habit with nothing asked of it that week, like one only put off, has no score to publish", () => {
    const saturday = day("2026-10-17")
    const putOff = historyAt(monday, [], habitId, [saturday])
    const late = { ...daily, trackedSince: saturday, makeUp: false }

    assert.deepStrictEqual(scoredHabits([late], putOff, week), [])
    assert.deepStrictEqual(scoredHabits([{ ...daily, makeUp: false }], historyAt(monday, []), week), [
      { habit: { ...daily, makeUp: false }, score: 0 }
    ])
  })
})
