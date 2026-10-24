import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, GroupId, HabitId } from "../../../kernel/Ids.ts"
import { GroupName } from "../../../domains/catalogue/Group.ts"
import { HabitName, PerWeek, RestDays, withDefaults } from "../../../domains/catalogue/Habit.ts"
import { apart, crowded, restBetween, groupHabits, groupNote, groupSlot, listed, scheduledWith } from "./habit.ts"

const habit = (id: string, name: string) => ({
  id: HabitId.make(id),
  archived: false,
  ...withDefaults(
    {
      categoryId: CategoryId.make("01900000-0000-7000-8000-0000000000c1"),
      name: HabitName.make(name),
      kind: "do",
      hue: "sage",
      trackedSince: Day.make("2026-10-01")
    },
    {}
  )
})

const gym = habit("01900000-0000-7000-8000-0000000000a1", "Gym")
const spinbike = habit("01900000-0000-7000-8000-0000000000a2", "Fitness")
const yoga = habit("01900000-0000-7000-8000-0000000000a3", "Yoga")

const group = (restDays: number) => ({
  id: GroupId.make("01900000-0000-7000-8000-0000000000f1"),
  name: GroupName.make("Workouts"),
  habitIds: [gym.id, spinbike.id],
  restDays: RestDays.make(restDays),
  startsOn: Day.make("2026-10-24")
})

describe("a habit's group, in words", () => {
  it("names the habits it is scheduled with and how far apart", () => {
    const habits = [gym, spinbike, yoga]

    assert.strictEqual(
      scheduledWith(gym.id, { habits, groups: [group(1)] }),
      "Scheduled with Fitness in Workouts: never on the same day, 1 rest day between"
    )
    assert.strictEqual(
      scheduledWith(spinbike.id, { habits, groups: [group(2)] }),
      "Scheduled with Gym in Workouts: never on the same day, 2 rest days between"
    )
    assert.strictEqual(
      scheduledWith(gym.id, { habits, groups: [group(0)] }),
      "Scheduled with Fitness in Workouts: never on the same day"
    )
    assert.isNull(scheduledWith(yoga.id, { habits, groups: [group(1)] }))
  })
})

const often = (perWeek: number) => ({ ...gym, perWeek: PerWeek.make(perWeek) })

describe("groups, in words", () => {
  const habits = [gym, spinbike, yoga]

  it("lists a group's habits and how far apart they stay", () => {
    assert.strictEqual(groupNote(group(1), habits), "Gym, Fitness · never on the same day, 1 rest day between")
    assert.strictEqual(groupHabits(group(1), habits), "Gym, Fitness")
    assert.strictEqual(restBetween(0), "Not on the same day")
    assert.strictEqual(restBetween(1), "1 rest day between")
    assert.strictEqual(restBetween(2), "2 rest days between")
    assert.strictEqual(listed([]), "")
    assert.strictEqual(listed(["Gym"]), "Gym")
    assert.strictEqual(listed(["Gym", "Fitness", "Yoga"]), "Gym, Fitness and Yoga")
  })

  it("says in a sentence what a group will do", () => {
    assert.strictEqual(apart([gym], 1), "Pick two or more habits to keep them apart.")
    assert.strictEqual(apart([gym, spinbike], 0), "Gym and Fitness never land on the same day.")
    assert.strictEqual(
      apart([gym, spinbike, yoga], 2),
      "Gym, Fitness and Yoga never land on the same day, with at least 2 rest days between them, across weeks too."
    )
  })

  it("notices when a group asks for more days than a week has", () => {
    assert.isFalse(crowded([often(1), often(1)], 1))
    assert.isFalse(crowded([often(2), often(2)], 1))
    assert.isTrue(crowded([often(3), often(2)], 1))
    assert.isTrue(crowded([often(7), often(1)], 0))
  })

  it("offers the habit editor what fits the habit: its group, the groups it could join, or nothing", () => {
    const catalogue = { habits, groups: [group(1)] }

    assert.deepStrictEqual(groupSlot({ habitId: null, kind: "do" }, catalogue, false), { _tag: "Unsaved" })
    assert.deepStrictEqual(groupSlot({ habitId: yoga.id, kind: "avoid" }, catalogue, false), { _tag: "Avoid" })
    assert.deepStrictEqual(groupSlot({ habitId: gym.id, kind: "do" }, catalogue, false), {
      _tag: "In",
      groupId: group(1).id,
      text: "Scheduled with Fitness in Workouts: never on the same day, 1 rest day between",
      last: true
    })
    assert.deepStrictEqual(
      groupSlot(
        { habitId: gym.id, kind: "do" },
        { habits, groups: [{ ...group(1), habitIds: [gym.id, spinbike.id, yoga.id] }] },
        false
      ),
      {
        _tag: "In",
        groupId: group(1).id,
        text: "Scheduled with Fitness, Yoga in Workouts: never on the same day, 1 rest day between",
        last: false
      }
    )
    assert.deepStrictEqual(groupSlot({ habitId: yoga.id, kind: "do" }, catalogue, true), {
      _tag: "Out",
      choosing: true,
      groups: [{ id: group(1).id, name: "Workouts", note: "Gym, Fitness · never on the same day, 1 rest day between" }]
    })
  })
})
