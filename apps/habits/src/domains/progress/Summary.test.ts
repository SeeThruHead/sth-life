import { assert, describe, it } from "@effect/vitest"
import { weekStart } from "@sth-life/kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { avoid, daily, daysAgo, historyOf, today } from "./fixtures.testing.ts"
import * as Plan from "./Plan.ts"
import * as Summary from "./Summary.ts"

describe("Summary", () => {
  it("sums up a habit today: how it stands, its count, streak, week, daily scores and counts", () => {
    const vitamins = { ...daily, trackedSince: daysAgo(2) }
    const summary = Summary.of(
      vitamins,
      historyOf([
        [0, 1],
        [1, 1],
        [5, 1]
      ])
    )

    assert.deepStrictEqual(summary.today, { _tag: "Done" })
    assert.deepInclude(summary, { count: 1, streak: 2, doneThisWeek: 1 })
    assert.deepStrictEqual(summary.values.slice(-4), [null, 0, 1, 1])
    assert.deepStrictEqual(Summary.of(avoid, historyOf([[0, 1]])).dailyCounts.slice(-1), [1])
  })

  it("a habit is due today unless it isn't tracked yet, isn't asked for today, or is one you avoid", () => {
    const history = historyOf([[1, 1]])
    const weekly = { ...daily, perWeek: 1 }
    const asked = Summary.isAskedToday(Summary.of(weekly, history))

    assert.isTrue(Summary.isDue(Summary.of(daily, history)))
    assert.strictEqual(Summary.isDue(Summary.of(weekly, history)), asked)
    assert.isFalse(Summary.isDue(Summary.of(avoid, history)))
    assert.isTrue(Summary.isAskedToday(Summary.of(avoid, history)))
    assert.isFalse(Summary.isDoneToday(Summary.of(daily, history)))
    assert.isTrue(Summary.isDoneToday(Summary.of(daily, historyOf([[0, 1]]))))
    assert.isFalse(Summary.isDue(Summary.of({ ...daily, trackedSince: daysAgo(-1) }, history)))
  })
})

describe("Summary.deferBlock", () => {
  const weeklies = Array.from({ length: 60 }, (_, index) => ({
    ...daily,
    id: HabitId.make(`01900000-0000-7000-8000-e000000000${String(index).padStart(2, "0")}`),
    perWeek: 1
  }))
  const weekly = weeklies.find((habit) => Plan.assigned(habit, weekStart(today))[0] === today)
  const elsewhere = weeklies.find((habit) => Plan.assigned(habit, weekStart(today))[0] !== today)
  const habit = weekly ?? { ...daily, perWeek: 1 }
  const blocked = (overrides: Partial<Summary.Standing> = {}, id = habit.id) =>
    Summary.deferBlock({ habits: [habit], groups: [], today, rows: [], deferrals: [], ...overrides }, id)

  it("a habit asked for today and not done yet can be put off", () => {
    assert.isDefined(weekly)
    assert.isNull(blocked())
    assert.isTrue(Summary.canDeferToday({ habits: [habit], groups: [], today, rows: [], deferrals: [] }, habit.id))
  })

  it("says why not: avoided, already put off, done, not due today, or no later day fits", () => {
    const other = elsewhere ?? habit

    assert.strictEqual(blocked({ habits: [{ ...habit, kind: "avoid" }] }), "Avoided")
    assert.strictEqual(blocked({ deferrals: [{ habitId: habit.id, day: today }] }), "AlreadyDeferred")
    assert.strictEqual(blocked({ rows: [{ habitId: habit.id, day: today, count: 1 }] }), "Done")
    assert.strictEqual(blocked({ habits: [] }), "NotDue")
    assert.strictEqual(blocked({ habits: [other] }, other.id), "NotDue")
    assert.strictEqual(blocked({ habits: [{ ...habit, perWeek: 7 }] }), "NoDayLeft")
  })
})

const groupOf = (salt: number) => {
  const id = (n: number) => HabitId.make(`01900000-0000-7000-8000-${String(salt).padStart(6, "0")}00000${n}`)
  const habits = [
    { ...daily, id: id(1), perWeek: 1, trackedSince: daysAgo(60) },
    { ...daily, id: id(2), perWeek: 1, trackedSince: daysAgo(60) },
    { ...daily, id: id(3), perWeek: 2, restDays: 1, trackedSince: daysAgo(60) }
  ]
  const groups = [{ id: `g${salt}`, habitIds: habits.map((habit) => habit.id), restDays: 1, startsOn: daysAgo(30) }]

  return { habits, groups }
}

type Shape = ReturnType<typeof groupOf>

const standing = (shape: Shape, putOff: ReadonlyArray<HabitId>): Summary.Standing => ({
  ...shape,
  today,
  rows: [],
  deferrals: putOff.map((habitId) => ({ habitId, day: today }))
})

const holds = (shape: Shape, putOff: ReadonlyArray<HabitId>) => (id: HabitId) => {
  if (putOff.includes(id)) return false

  return Summary.deferBlock(standing(shape, putOff), id) !== "NotDue"
}

const holder = (shape: Shape, putOff: ReadonlyArray<HabitId>) =>
  shape.habits.map((habit) => habit.id).find(holds(shape, putOff))

const turns = (shape: Shape): ReadonlyArray<HabitId> =>
  [0, 1, 2].reduce<ReadonlyArray<HabitId>>((taken) => {
    const next = holder(shape, taken)

    return next === undefined ? taken : [...taken, next]
  }, [])

describe("Summary.deferring in a group", () => {
  const cycles = Array.from({ length: 80 }, (_, salt) => groupOf(salt)).flatMap((shape) => {
    const [first, second, third] = turns(shape)
    if (third === undefined) return []

    return first === undefined || second === undefined ? [] : [{ shape, first, second, third }]
  })

  it("hands today on to each habit in turn, then puts every deferral back", () => {
    const found = cycles[0]
    if (found === undefined) return assert.fail("no group in the sample hands today on twice")
    const { shape, first, second, third } = found

    assert.deepStrictEqual(Summary.deferring(standing(shape, []), first), { _tag: "Defer" })
    assert.deepStrictEqual(Summary.deferring(standing(shape, [first]), second), { _tag: "Defer" })
    const last = Summary.deferring(standing(shape, [first, second]), third)

    assert.strictEqual(last._tag, "Cycle")
    assert.sameMembers(last._tag === "Cycle" ? [...last.withdraw] : [], [first, second])
  })
})
