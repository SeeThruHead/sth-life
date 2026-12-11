import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, atNow, givenCategory, givenHabit, signedIn, TestServices } from "../../../test/support.ts"
import { Target } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { BoardName } from "@sth-life/habits-domain/dashboards/Board.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { updatePreferences } from "../account/handlers.ts"
import { createBoard, saveBoard } from "../dashboards/handlers.ts"
import { archiveHabit, removeGroup, saveGroup } from "../habits/handlers.ts"
import { GroupName } from "@sth-life/habits-domain/catalogue/Group.ts"
import { RestDays } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { logHabit, undoLast } from "../log/handlers.ts"
import { exportData, importData } from "./handlers.ts"

const someoneElse = Effect.gen(function* () {
  const identity = yield* Identity

  const userId = yield* identity.provisionUser({
    subject: Subject.make("pocket-id|restored"),
    displayName: DisplayName.make("Restored")
  })

  return Actor.of({ userId })
})

const contentsOf = (file: string): unknown => JSON.parse(file).data

const withHistory = Effect.gen(function* () {
  yield* atNow
  const actor = yield* signedIn
  const run = asActor(actor)
  const fitness = yield* givenCategory(actor.userId)
  const gym = yield* givenHabit(actor.userId, fitness)
  const water = yield* givenHabit(actor.userId, fitness, "Water", { measure: "count", target: Target.make(3) })
  const alcohol = yield* givenHabit(actor.userId, fitness, "Alcohol", { kind: "avoid" })
  yield* logHabit.run({ habitId: gym.id }).pipe(run)
  yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-01") }).pipe(run)
  yield* logHabit.run({ habitId: water.id }).pipe(run)
  yield* undoLast.run({ habitId: water.id }).pipe(run)
  yield* logHabit.run({ habitId: alcohol.id }).pipe(run)
  yield* archiveHabit.run({ habitId: alcohol.id }).pipe(run)
  const board = yield* createBoard.run({ name: BoardName.make("Mine") }).pipe(run)
  yield* createBoard.run({ name: BoardName.make("Untouched") }).pipe(run)
  yield* TestClock.adjust("1 hour")
  yield* saveBoard.run({ boardId: board.id, name: BoardName.make("Renamed"), tiles: [] }).pipe(run)
  yield* updatePreferences.run({ away: true }).pipe(run)
  const pair = { name: GroupName.make("Pair"), habitIds: [gym.id, water.id], restDays: RestDays.make(1) }
  const first = yield* saveGroup.run(pair).pipe(run)
  yield* removeGroup.run({ groupId: first.id }).pipe(run)
  yield* saveGroup.run({ ...pair, name: GroupName.make("Again") }).pipe(run)

  return run
})

describe("backup handlers", () => {
  it.effect("an export restored into an empty account exports exactly the same data", () =>
    Effect.gen(function* () {
      const run = yield* withHistory
      const original = yield* exportData.run({}).pipe(run)
      const stranger = yield* someoneElse
      const restoredBy = asActor(stranger)
      yield* createBoard.run({ name: BoardName.make("Seeded") }).pipe(restoredBy)

      const restored = yield* importData.run({ file: original.file }).pipe(restoredBy)
      const again = yield* exportData.run({}).pipe(restoredBy)

      assert.deepStrictEqual(restored, { categories: 1, habits: 3, entries: 5, boards: 2 })
      assert.deepStrictEqual(contentsOf(again.file), contentsOf(original.file))
      assert.include((yield* exportData.run({ readable: true }).pipe(run)).file, '\n  "format": "sth-life/habits"')
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "refuses to restore into an account that has habits, a file that isn't a backup, and contents habits can't use",
    () =>
      Effect.gen(function* () {
        const run = yield* withHistory
        const original = yield* exportData.run({}).pipe(run)
        const stranger = yield* someoneElse
        const empty = asActor(stranger)
        const unusable = original.file.replace('"kind":"avoid"', '"kind":"sometimes"')

        const notEmpty = yield* importData.run({ file: original.file }).pipe(run, Effect.flip)
        const notBackup = yield* importData.run({ file: "hello" }).pipe(empty, Effect.flip)
        const unfit = yield* importData.run({ file: unusable }).pipe(empty, Effect.flip)

        assert.strictEqual(notEmpty._tag, "AccountNotEmpty")
        assert.strictEqual(
          notEmpty.message,
          "This account already has habits; your data can only be imported into an account with none"
        )
        assert.deepStrictEqual([notBackup._tag, notBackup.message], ["BackupUnreadable", "That file isn't a backup"])
        assert.strictEqual(unfit.message, "That backup's contents don't fit this version of habits")
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("a file from before groups existed (format 1) still restores, with no groups", () =>
    Effect.gen(function* () {
      const run = yield* withHistory
      const original = JSON.parse((yield* exportData.run({}).pipe(run)).file)
      const { groups: _groups, ...withoutGroups } = original.data
      const older = JSON.stringify({ ...original, version: 1, data: withoutGroups })
      const stranger = yield* someoneElse
      const restoredBy = asActor(stranger)

      const restored = yield* importData.run({ file: older }).pipe(restoredBy)
      const again = JSON.parse((yield* exportData.run({}).pipe(restoredBy)).file)

      assert.deepStrictEqual(restored, { categories: 1, habits: 3, entries: 5, boards: 2 })
      assert.deepStrictEqual(again.version, 2)
      assert.deepStrictEqual(again.data.groups, [])
    }).pipe(Effect.provide(TestServices))
  )
})
