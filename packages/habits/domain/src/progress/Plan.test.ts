import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { addDays, daysBetween, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { HabitId } from "../Ids.ts"
import { daily, today } from "./fixtures.testing.ts"
import * as Plan from "./Plan.ts"
import { spaced } from "./Rules.ts"
import type { Rules } from "./Rules.ts"

const Int = (minimum: number, maximum: number) =>
  Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum, maximum })))

const sunday = weekStart(today)

const gaps = (days: ReadonlyArray<Day>) => days.slice(1).map((day, index) => daysBetween(days[index] ?? day, day))

const candidates = (perWeek: number, restDays: number) =>
  Array.from({ length: 40 }, (_, index) => ({
    ...daily,
    id: HabitId.make(`01900000-0000-7000-8000-c000000000${String(index).padStart(2, "0")}`),
    perWeek,
    restDays,
    trackedSince: addDays(sunday, -30)
  }))

const none = () => []

const deferring = (day: Day) => () => [day]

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

    it("moves a deferred session to another day that keeps the group's spacing", () => {
      const [gymRules, pelotonRules] = spaced([gym, spinbike], [group])
      const gymPlanned = gymRules ?? gym
      const pelotonPlanned = pelotonRules ?? spinbike
      const weeks = Array.from({ length: 20 }, (_, index) => addDays(weekStart(startsOn), index * 7))

      const week =
        weeks.find((start) => {
          const day = Plan.assigned(gymPlanned, start)[0] ?? start

          return Plan.canDefer(gymPlanned, day, () => [])
        }) ?? sunday

      const day = Plan.assigned(gymPlanned, week)[0] ?? week
      const deferrals = (id: HabitId) => (id === gymId ? [day] : [])
      const moved = Plan.assigned(gymPlanned, week, deferrals)
      const all = [...moved, ...Plan.assigned(pelotonPlanned, week, deferrals)].toSorted()

      assert.lengthOf(moved, 1)
      assert.isTrue(moved.every((each) => each > day))
      assert.isTrue(gaps(all).every((gap) => gap >= 2))
    })

    it.prop(
      "whatever is put off, every session stays in its week, apart from the group's others and from its own last one",
      {
        rest0: Int(0, 3),
        rest1: Int(0, 3),
        rest2: Int(0, 3),
        week0: Int(1, 3),
        week1: Int(1, 3),
        week2: Int(1, 3),
        groupRest: Int(0, 2),
        first: Int(0, 20),
        second: Int(0, 20),
        third: Int(0, 20),
        salt: Int(0, 999),
        fresh: Int(0, 1)
      },
      ({ rest0, rest1, rest2, week0, week1, week2, groupRest, first, second, third, salt, fresh }) => {
        const rests = [rest0, rest1, rest2]
        const perWeeks = [week0, week1, week2]
        const putOff = [first, second, third].map((code) => [code % 3, Math.floor(code / 3)] as const)

        const ids = [0, 1, 2].map((index) =>
          HabitId.make(`01900000-0000-7000-8000-${String(salt).padStart(9, "0")}00${index}`)
        )

        const members = ids.map((id, index) => ({
          ...daily,
          id,
          perWeek: perWeeks[index] ?? 1,
          restDays: rests[index] ?? 0,
          trackedSince: fresh === 1 ? sunday : addDays(sunday, -28)
        }))

        const begins = fresh === 1 ? sunday : addDays(sunday, -14)
        const planned = spaced(members, [{ id: `p${salt}`, habitIds: ids, restDays: groupRest, startsOn: begins }])

        const deferrals = (id: HabitId) =>
          putOff.flatMap(([member, offset]) => (ids[member] === id ? [addDays(sunday, offset)] : []))

        const plans = planned.map((member) => Plan.weeks(member, addDays(sunday, 6), deferrals))
        const thisWeek = plans.map((weeks) => weeks.get(sunday) ?? [])
        const all = thisWeek.flat().toSorted()

        assert.isTrue(all.every((day) => weekStart(day) === sunday))
        assert.isTrue(gaps(all).every((gap) => gap > groupRest))
        assert.isTrue(thisWeek.every((days, index) => gaps(days).every((gap) => gap > (planned[index]?.restDays ?? 0))))
      },
      { timeout: 120_000 }
    )

    it("hands today to a group habit that has no session that week, and drops it once every habit has put it off", () => {
      const trioIds = [gymId, pelotonId, HabitId.make("01900000-0000-7000-8000-a00000000006")]

      const trio = [
        { ...gym, perWeek: 1 },
        { ...spinbike, perWeek: 1 },
        { ...daily, id: trioIds[2] ?? gymId, perWeek: 2, restDays: 1, trackedSince: addDays(sunday, -120) }
      ]

      const members = spaced(trio, [{ ...group, habitIds: trioIds }])
      const weeks = Array.from({ length: 30 }, (_, index) => addDays(weekStart(startsOn), index * 7))

      const planOf = (start: Day, putOff: ReadonlyArray<HabitId>, day: Day) =>
        members.map((member) => Plan.assigned(member, start, (id) => (putOff.includes(id) ? [day] : [])))

      const ownerOf = (start: Day, putOff: ReadonlyArray<HabitId>, day: Day) =>
        members.find((_, index) => (planOf(start, putOff, day)[index] ?? []).includes(day))?.id

      const scenes = weeks.flatMap((start) => {
        const plan = planOf(start, [], start)
        const empty = members.find((_, index) => (plan[index] ?? []).length === 0)
        const day = plan.flat().toSorted()[0]

        if (empty === undefined) return []

        return day === undefined ? [] : [{ start, day, empty }]
      })

      const scene = scenes[0]

      if (scene === undefined) return assert.fail("no week leaves a group habit without a session")
      const { start, day, empty } = scene
      const first = ownerOf(start, [], day) ?? gymId
      const second = ownerOf(start, [first], day) ?? gymId
      const third = ownerOf(start, [first, second], day)
      const everyone = trioIds.filter((id) => id !== undefined)

      assert.strictEqual(third, empty.id)
      assert.isUndefined(ownerOf(start, everyone, day))
      assert.deepStrictEqual(planOf(start, [], addDays(day, 1)), planOf(start, [], start))
    })

    describe("with three habits filling the week", () => {
      const pushupsId = HabitId.make("01900000-0000-7000-8000-a00000000005")
      const pushups: Rules = { ...daily, id: pushupsId, perWeek: 2, restDays: 1, trackedSince: addDays(sunday, -120) }
      const trio = { ...group, habitIds: [gymId, pelotonId, pushupsId] }
      const [gymRules, pelotonRules, pushupsRules] = spaced([gym, spinbike, pushups], [trio])
      const members = [gymRules ?? gym, pelotonRules ?? spinbike, pushupsRules ?? pushups]
      const weeks = Array.from({ length: 30 }, (_, index) => addDays(weekStart(startsOn), index * 7))

      const planOf = (start: Day, deferrals: Plan.Deferrals) =>
        members.map((member) => Plan.assigned(member, start, deferrals))

      const firstOwner = (start: Day, deferrals: Plan.Deferrals) => {
        const plans = planOf(start, deferrals)
        const first = plans.flat().toSorted()[0] ?? start

        return { first, owner: members.find((_, index) => (plans[index] ?? []).includes(first)) }
      }

      const opening = weeks.filter((start) => {
        const { owner } = firstOwner(start, () => [])

        return owner?.id === gymId && planOf(start, () => []).flat().length === 3
      })

      it("hands the deferred day to the group's next session, then the one after, keeping every session and the spacing", () => {
        assert.isAbove(opening.length, 0)
        opening.forEach((start) => {
          const { first } = firstOwner(start, () => [])
          const once = (id: HabitId) => (id === gymId ? [first] : [])
          const takenBy = firstOwner(start, once).owner
          const twice = (id: HabitId) => (id === gymId || id === takenBy?.id ? [first] : [])
          const third = firstOwner(start, twice).owner
          const all = planOf(start, twice).flat().toSorted()

          assert.notStrictEqual(takenBy?.id, gymId)
          assert.isTrue(Plan.canDefer(members[0] ?? gym, first, () => []))
          assert.notInclude([gymId, takenBy?.id], third?.id)
          assert.lengthOf(all, 3)
          assert.strictEqual(all[0], first)
          assert.isTrue(gaps(all).every((gap) => gap >= 2))
        })
      })
    })
  })

  describe("a deferred day", () => {
    const early = candidates(1, 0).filter((habit) => (Plan.assigned(habit, sunday)[0] ?? sunday) <= addDays(sunday, 3))

    it("moves the session to a later day of the same week, and not always the next one", () => {
      const moves = early.map((habit) => {
        const day = Plan.assigned(habit, sunday)[0] ?? sunday
        const moved = Plan.assigned(habit, sunday, deferring(day))

        assert.lengthOf(moved, 1)
        assert.isTrue(moved.every((each) => each > day && weekStart(each) === sunday))

        return daysBetween(day, moved[0] ?? day)
      })

      assert.isAbove(early.length, 3)
      assert.isAbove(new Set(moves).size, 1)
    })

    it("moves to the same day every time it is asked", () => {
      const habit = early[0] ?? daily
      const day = Plan.assigned(habit, sunday)[0] ?? sunday

      assert.deepStrictEqual(Plan.assigned(habit, sunday, deferring(day)), Plan.assigned(habit, sunday, deferring(day)))
    })

    it("never moves a session onto another day put off that week", () => {
      const moved = early.map((habit) => {
        const day = Plan.assigned(habit, sunday)[0] ?? sunday
        const next = addDays(day, 1)

        return { next, days: Plan.assigned(habit, sunday, () => [day, next]) }
      })

      assert.isTrue(moved.every(({ next, days }) => !days.includes(next)))
      assert.isTrue(moved.some(({ days }) => days.length === 1))
    })

    it("keeps the sessions before it and changes nothing when the day wasn't asked for", () => {
      const habit = candidates(3, 0).find((each) => (Plan.assigned(each, sunday)[1] ?? sunday) <= addDays(sunday, 4))
      const planned = Plan.assigned(habit ?? daily, sunday)
      const [first = sunday, second = sunday] = planned

      const off = Array.from({ length: 7 }, (_, offset) => addDays(sunday, offset)).find(
        (day) => !planned.includes(day)
      )

      assert.deepStrictEqual(Plan.assigned(habit ?? daily, sunday, deferring(second)).slice(0, 1), [first])
      assert.notInclude(Plan.assigned(habit ?? daily, sunday, deferring(second)), second)
      assert.deepStrictEqual(Plan.assigned(habit ?? daily, sunday, deferring(off ?? sunday)), planned)
    })

    it("can be deferred only when every session still fits later in the week", () => {
      const habit = early[0] ?? daily
      const day = Plan.assigned(habit, sunday)[0] ?? sunday
      const saturday = addDays(sunday, 6)
      const late = candidates(1, 0).find((each) => Plan.assigned(each, sunday)[0] === saturday)
      const off = day === sunday ? addDays(sunday, 1) : sunday

      assert.isTrue(Plan.canDefer(habit, day, none))
      assert.isFalse(Plan.canDefer(habit, off, none))
      assert.isFalse(Plan.canDefer(late ?? { ...daily, perWeek: 1, trackedSince: saturday }, saturday, none))
      assert.isFalse(Plan.canDefer(daily, sunday, none))
      assert.isFalse(Plan.canDefer({ ...habit, kind: "avoid" }, day, none))
    })

    it.prop(
      "week after week, deferring a session keeps every session spaced by the rest days and off every deferred day",
      { perWeek: Int(1, 4), restDays: Int(0, 2), id: Int(0, 9999), which: Int(0, 3) },
      ({ perWeek, restDays, id, which }) => {
        const habit = {
          ...daily,
          id: HabitId.make(`01900000-0000-7000-8000-${String(id).padStart(12, "0")}`),
          perWeek,
          restDays,
          trackedSince: addDays(sunday, -7)
        }

        const starts = Array.from({ length: 6 }, (_, week) => addDays(sunday, week * 7))

        const deferred = starts.flatMap((start) => {
          const days = Plan.assigned(habit, start)

          return days.slice(Math.min(which, days.length - 1), Math.min(which, days.length - 1) + 1)
        })

        const plan = Plan.weeks(habit, addDays(sunday, 42), () => deferred)
        const all = starts.flatMap((start) => plan.get(start) ?? [])

        assert.isTrue(gaps(all).every((gap) => gap > restDays))
        assert.isTrue(all.every((day) => !deferred.includes(day)))
        assert.isTrue(starts.every((start) => (plan.get(start) ?? []).every((day) => weekStart(day) === start)))
      }
    )
  })
})
