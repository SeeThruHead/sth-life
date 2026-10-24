import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, GroupId, HabitId } from "../../../kernel/Ids.ts"
import { GroupName } from "../../../domains/catalogue/Group.ts"
import { HabitName, RestDays, withDefaults } from "../../../domains/catalogue/Habit.ts"
import { scheduledWith } from "./habit.ts"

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
