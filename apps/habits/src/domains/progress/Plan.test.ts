import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { addDays, daysBetween, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { daily, today } from "./fixtures.testing.ts"
import * as Plan from "./Plan.ts"
import { spaced } from "./Rules.ts"
import type { Rules } from "./Rules.ts"

const Int = (minimum: number, maximum: number) =>
  Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum, maximum })))

const sunday = weekStart(today)

const gaps = (days: ReadonlyArray<Day>) => days.slice(1).map((day, index) => daysBetween(days[index] ?? day, day))

const weeksAhead = (rules: Rules, from: Day, count: number) =>
  Array.from({ length: count }, (_, week) => Plan.assigned(rules, addDays(from, week * 7)))

describe("Plan", () => {
  it("a daily habit is on every day of the week", () => {
    assert.deepStrictEqual(
      Plan.assigned(daily, sunday),
      Array.from({ length: 7 }, (_, offset) => addDays(sunday, offset))
    )
  })

  it("the same habit gets the same days for the same week, every time it is asked", () => {
    const weekly = { ...daily, perWeek: 2, restDays: 1 }

    assert.deepStrictEqual(Plan.assigned(weekly, sunday), Plan.assigned(weekly, sunday))
  })

  it("a once-a-week habit doesn't land on the same weekday every week", () => {
    const weekly = { ...daily, perWeek: 1 }
    const weekdays = new Set(
      Array.from({ length: 12 }, (_, week) => {
        const start = addDays(sunday, week * 7)

        return daysBetween(start, Plan.assigned(weekly, start)[0] ?? start)
      })
    )

    assert.isAbove(weekdays.size, 2)
  })

  it("two habits with the same rules usually land on different days", () => {
    const habits = Array.from({ length: 8 }, (_, index) => ({
      ...daily,
      id: HabitId.make(`01900000-0000-7000-8000-a0000000010${index}`),
      perWeek: 1
    }))

    assert.isAbove(new Set(habits.map((habit) => Plan.assigned(habit, sunday)[0])).size, 2)
  })

  it("a habit is never asked for before the day it was tracked from", () => {
    const wednesday = addDays(sunday, 3)
    const fresh = { ...daily, perWeek: 3, restDays: 0, trackedSince: wednesday }

    assert.isTrue(Plan.assigned(fresh, sunday).every((day) => day >= wednesday))
    assert.strictEqual(Plan.assigned(fresh, sunday).length, 3)
    assert.deepStrictEqual(Plan.assigned(fresh, addDays(sunday, -7)), [])
    assert.deepStrictEqual(Plan.assigned({ ...daily, trackedSince: addDays(sunday, 6) }, sunday), [addDays(sunday, 6)])
  })

  it.prop(
    "week after week, every session is inside its week, after tracking began, as many as asked where they fit, and spaced by the rest days even across weeks",
    { perWeek: Int(1, 7), restDays: Int(0, 3), since: Int(0, 6), id: Int(0, 9999) },
    ({ perWeek, restDays, since, id }) => {
      const habit = {
        ...daily,
        id: HabitId.make(`01900000-0000-7000-8000-${String(id).padStart(12, "0")}`),
        perWeek,
        restDays,
        trackedSince: addDays(sunday, since)
      }
      const starts = Array.from({ length: 10 }, (_, week) => addDays(sunday, week * 7))
      const plan = Plan.weeks(habit, addDays(sunday, 70))
      const all = starts.flatMap((start) => plan.get(start) ?? [])

      assert.isTrue(gaps(all).every((gap) => gap > restDays))
      assert.isTrue(all.every((day) => day >= habit.trackedSince))
      assert.isTrue(starts.every((start) => (plan.get(start) ?? []).every((day) => weekStart(day) === start)))
      assert.isTrue(
        starts.every((start, index) => {
          const days = plan.get(start) ?? []
          const before = index === 0 ? [] : (plan.get(starts[index - 1] ?? start) ?? [])
          const open = Math.max(
            index === 0 ? since : 0,
            before.length === 0 ? 0 : daysBetween(start, before[before.length - 1] ?? start) + restDays + 1
          )

          return days.length === Math.min(perWeek, Math.floor((6 - open) / (restDays + 1)) + 1)
        })
      )
    }
  )

  describe("a group", () => {
    const gymId = HabitId.make("01900000-0000-7000-8000-a00000000002")
    const pelotonId = HabitId.make("01900000-0000-7000-8000-a00000000003")
    const startsOn = addDays(sunday, -56)
    const gym: Rules = { ...daily, id: gymId, perWeek: 1, trackedSince: addDays(sunday, -120) }
    const spinbike: Rules = { ...daily, id: pelotonId, perWeek: 1, trackedSince: addDays(sunday, -120) }
    const group = { id: "workouts", habitIds: [gymId, pelotonId], restDays: 1, startsOn }

    it("keeps its habits off the same day with a rest day between, across weeks too, each still once a week", () => {
      const [gymRules, pelotonRules] = spaced([gym, spinbike], [group])
      const gymDays = weeksAhead(gymRules ?? gym, weekStart(startsOn), 20)
      const pelotonDays = weeksAhead(pelotonRules ?? spinbike, weekStart(startsOn), 20)
      const all = [...gymDays.flat(), ...pelotonDays.flat()].toSorted()

      assert.isTrue(gymDays.every((days) => days.length === 1))
      assert.isTrue(pelotonDays.every((days) => days.length === 1))
      assert.isTrue(gaps(all).every((gap) => gap >= 2))
    })

    it("plans its habits together from their very first week when they start with the group", () => {
      const fresh = [
        { ...gym, trackedSince: sunday },
        { ...spinbike, trackedSince: sunday }
      ]
      const [first, second] = spaced(fresh, [{ ...group, startsOn: sunday }])
      const days = [...Plan.assigned(first ?? gym, sunday), ...Plan.assigned(second ?? spinbike, sunday)].toSorted()

      assert.lengthOf(days, 2)
      assert.isTrue(gaps(days).every((gap) => gap >= 2))
    })

    it("leaves the weeks before it started as each habit had them", () => {
      const [gymRules] = spaced([gym, spinbike], [group])
      const earlier = addDays(weekStart(startsOn), -14)

      assert.deepStrictEqual(Plan.assigned(gymRules ?? gym, earlier), Plan.assigned(gym, earlier))
    })

    it("fits as many sessions as the spacing allows when not all of them fit", () => {
      const busy = [
        { ...gym, perWeek: 4 },
        { ...spinbike, perWeek: 4 }
      ]
      const [first, second] = spaced(busy, [group])
      const week = addDays(weekStart(startsOn), 21)
      const days = [...Plan.assigned(first ?? gym, week), ...Plan.assigned(second ?? spinbike, week)].toSorted()

      assert.isAtLeast(days.length, 3)
      assert.isAtMost(days.length, 4)
      assert.isTrue(gaps(days).every((gap) => gap >= 2))
    })

    it("respects each habit's own rest days and the day it started being tracked", () => {
      const late = { ...spinbike, perWeek: 2, restDays: 2, trackedSince: addDays(sunday, 2) }
      const [, lateRules] = spaced([gym, late], [{ ...group, restDays: 0 }])
      const days = Plan.assigned(lateRules ?? late, sunday)

      assert.isTrue(days.every((day) => day >= late.trackedSince))
      assert.isTrue(gaps(days).every((gap) => gap >= 3))
    })

    it("changes nothing for a habit outside every group, or a group left with one habit to schedule", () => {
      const avoided = { ...spinbike, id: HabitId.make("01900000-0000-7000-8000-a00000000004"), kind: "avoid" as const }

      const [, , avoidedRules] = spaced(
        [gym, spinbike, avoided],
        [{ ...group, habitIds: [gymId, pelotonId, avoided.id] }]
      )
      assert.deepStrictEqual(Plan.assigned(avoidedRules ?? avoided, sunday), Plan.assigned(avoided, sunday))
      assert.deepStrictEqual(spaced([gym], [group]), [gym])
      assert.deepStrictEqual(spaced([gym, avoided], [group]), [gym, avoided])
      assert.deepStrictEqual(spaced([{ ...daily }], []), [daily])
    })
  })
})
