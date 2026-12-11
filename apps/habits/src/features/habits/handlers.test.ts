import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, at, atNow, givenCategory, givenHabit, signedIn, TestServices } from "../../../test/support.ts"
import { CategoryName } from "@sth-life/habits-domain/catalogue/Category.ts"
import { HabitName, PerWeek, Target, Unit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, GroupId } from "@sth-life/habits-domain/Ids.ts"
import { GroupName } from "@sth-life/habits-domain/catalogue/Group.ts"
import { RestDays } from "@sth-life/habits-domain/catalogue/Habit.ts"
import {
  archiveHabit,
  createCategory,
  createHabit,
  listHabits,
  removeGroup,
  saveGroup,
  updateCategory,
  updateHabit
} from "./handlers.ts"

describe("habit handlers", () => {
  it.effect("create a habit with sensible defaults and the category's colour", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const reading = yield* createCategory.run({ name: CategoryName.make("Reading"), hue: "clay" }).pipe(run)

      const habit = yield* createHabit
        .run({ categoryId: reading.id, name: HabitName.make("Read 20 minutes"), kind: "do" })
        .pipe(run)

      assert.deepInclude<object>(habit, {
        hue: "clay",
        measure: "check",
        target: 1,
        unit: "",
        perWeek: 7,
        restDays: 0,
        slot: "anytime",
        weight: 1,
        streak: false
      })
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a habit made after midnight but before the day turns over at 2 a.m. is tracked from the evening's day",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        const health = yield* createCategory.run({ name: CategoryName.make("Health"), hue: "sky" }).pipe(run)

        const create = (name: string) =>
          createHabit.run({ categoryId: health.id, name: HabitName.make(name), kind: "do" }).pipe(run)

        yield* at("2026-10-19T04:26:00Z")
        const lateNight = yield* create("Steps")
        yield* at("2026-10-19T06:30:00Z")
        const morning = yield* create("Water")

        assert.strictEqual(lateNight.trackedSince, "2026-10-18")
        assert.strictEqual(morning.trackedSince, "2026-10-19")
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("track a new habit from today, or from the day it was said to have started", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      const health = yield* createCategory.run({ name: CategoryName.make("Health"), hue: "sky" }).pipe(run)

      const fresh = yield* createHabit
        .run({ categoryId: health.id, name: HabitName.make("Stretch"), kind: "do" })
        .pipe(run)

      const sober = yield* createHabit
        .run({
          categoryId: health.id,
          name: HabitName.make("Alcohol"),
          kind: "avoid",
          trackedSince: Day.make("2026-10-10")
        })
        .pipe(run)

      const moved = yield* updateHabit.run({ habitId: fresh.id, trackedSince: Day.make("2026-10-01") }).pipe(run)

      assert.strictEqual(fresh.trackedSince, "2026-10-18")
      assert.strictEqual(sober.trackedSince, "2026-10-10")
      assert.strictEqual(moved.trackedSince, "2026-10-01")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("keep a streak for avoided habits unless told not to", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      const health = yield* createCategory.run({ name: CategoryName.make("Health"), hue: "sky" }).pipe(run)

      const candy = yield* createHabit
        .run({ categoryId: health.id, name: HabitName.make("Candy"), kind: "avoid" })
        .pipe(run)

      const quiet = yield* createHabit
        .run({ categoryId: health.id, name: HabitName.make("Soda"), kind: "avoid", streak: false })
        .pipe(run)

      assert.isTrue(candy.streak)
      assert.isFalse(quiet.streak)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("take the options they are given", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const health = yield* createCategory.run({ name: CategoryName.make("Health"), hue: "sky" }).pipe(run)

      const water = yield* createHabit
        .run({
          categoryId: health.id,
          name: HabitName.make("Water"),
          kind: "do",
          measure: "count",
          target: Target.make(8),
          unit: Unit.make("cups"),
          slot: "afternoon",
          hue: "rose"
        })
        .pipe(run)

      assert.deepInclude<object>(water, { measure: "count", target: 8, unit: "cups", slot: "afternoon", hue: "rose" })
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("refuse a habit in a category that doesn't exist", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn

      const error = yield* createHabit
        .run({
          categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001"),
          name: HabitName.make("X"),
          kind: "do"
        })
        .pipe(asActor(actor), Effect.flip)

      assert.strictEqual(error._tag, "CategoryNotFound")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("update only the fields given, rename categories and archive", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const fitness = yield* createCategory.run({ name: CategoryName.make("Fitness"), hue: "sage" }).pipe(run)
      const gym = yield* createHabit.run({ categoryId: fitness.id, name: HabitName.make("Gym"), kind: "do" }).pipe(run)

      const updated = yield* updateHabit.run({ habitId: gym.id, perWeek: PerWeek.make(3), slot: "evening" }).pipe(run)

      const renamed = yield* updateCategory
        .run({ categoryId: fitness.id, name: CategoryName.make("Movement"), hue: "sky" })
        .pipe(run)

      const before = yield* listHabits.run({}).pipe(run)
      yield* archiveHabit.run({ habitId: gym.id }).pipe(run)
      const after = yield* listHabits.run({}).pipe(run)
      const everything = yield* listHabits.run({ includeArchived: true }).pipe(run)

      assert.deepInclude<object>(updated, { name: "Gym", perWeek: 3, slot: "evening", kind: "do" })
      assert.strictEqual(renamed.name, "Movement")
      assert.deepStrictEqual(
        before.categories.map((category) => category.name),
        ["Movement"]
      )
      assert.lengthOf(before.habits, 1)
      assert.lengthOf(after.habits, 0)
      assert.isTrue(everything.habits[0]?.archived)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "groups schedule habits together: made, renamed in place keeping the week they started, listed, removed",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        const fitness = yield* givenCategory(actor.userId)
        const gym = yield* givenHabit(actor.userId, fitness, "Gym", { perWeek: PerWeek.make(1) })
        const spinbike = yield* givenHabit(actor.userId, fitness, "Fitness", { perWeek: PerWeek.make(1) })
        const fields = { name: GroupName.make("Workouts"), habitIds: [gym.id, spinbike.id], restDays: RestDays.make(1) }

        const made = yield* saveGroup.run(fields).pipe(run)
        yield* at("2026-11-02T16:00:00Z")

        const renamed = yield* saveGroup
          .run({ ...fields, groupId: made.id, name: GroupName.make("Training") })
          .pipe(run)

        const listed = yield* listHabits.run({}).pipe(run)
        yield* removeGroup.run({ groupId: made.id }).pipe(run)
        const after = yield* listHabits.run({}).pipe(run)

        assert.deepStrictEqual(renamed, { ...made, name: GroupName.make("Training") })
        assert.deepStrictEqual(listed.groups, [renamed])
        assert.deepStrictEqual(after.groups, [])
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("refuses a group it can't find, a habit it can't find, and a habit already in another group", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const fitness = yield* givenCategory(actor.userId)
      const gym = yield* givenHabit(actor.userId, fitness, "Gym")
      const spinbike = yield* givenHabit(actor.userId, fitness, "Fitness")
      const yoga = yield* givenHabit(actor.userId, fitness, "Yoga")
      const missing = GroupId.make("01900000-0000-7000-8000-0000000000f9")
      const fields = { name: GroupName.make("Workouts"), habitIds: [gym.id, spinbike.id], restDays: RestDays.make(0) }
      yield* saveGroup.run(fields).pipe(run)
      yield* archiveHabit.run({ habitId: yoga.id }).pipe(run)

      const unknownGroup = yield* saveGroup.run({ ...fields, groupId: missing }).pipe(run, Effect.flip)
      const unknownHabit = yield* saveGroup.run({ ...fields, habitIds: [gym.id, yoga.id] }).pipe(run, Effect.flip)
      const taken = yield* saveGroup.run({ ...fields, name: GroupName.make("Again") }).pipe(run, Effect.flip)
      const removeMissing = yield* removeGroup.run({ groupId: missing }).pipe(run, Effect.flip)

      assert.deepStrictEqual(
        [unknownGroup._tag, unknownHabit._tag, taken._tag, removeMissing._tag],
        ["GroupNotFound", "HabitNotFound", "HabitInAnotherGroup", "GroupNotFound"]
      )
    }).pipe(Effect.provide(TestServices))
  )
})
