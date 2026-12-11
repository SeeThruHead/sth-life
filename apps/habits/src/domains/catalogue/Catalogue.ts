import { Context, DateTime, Effect, Layer, Option } from "effect"
import type { SecureRandom } from "effect/crypto"
import { AuditId, CategoryId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import type { UserId } from "@sth-life/habits-domain/Ids.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { CatalogueRepo } from "./CatalogueRepo.ts"
import type { CatalogueBackup } from "./CatalogueRepo.ts"
import { CategoryNotFound } from "@sth-life/habits-domain/catalogue/Category.ts"
import { GroupNotFound, HabitInAnotherGroup, clashes } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Group, GroupFields } from "@sth-life/habits-domain/catalogue/Group.ts"
import { HabitNotFound, applyPatch, covering } from "@sth-life/habits-domain/catalogue/Habit.ts"
import type { Category, CategoryFields } from "@sth-life/habits-domain/catalogue/Category.ts"
import type { Change } from "@sth-life/habits-domain/catalogue/Change.ts"
import type { Habit, HabitConfig, HabitPatch } from "@sth-life/habits-domain/catalogue/Habit.ts"

export class Catalogue extends Context.Service<
  Catalogue,
  {
    createCategory(userId: UserId, fields: CategoryFields): Effect.Effect<Category>
    updateCategory(userId: UserId, id: CategoryId, fields: CategoryFields): Effect.Effect<Category, CategoryNotFound>
    listCategories(userId: UserId): Effect.Effect<ReadonlyArray<Category>>
    createHabit(userId: UserId, config: HabitConfig): Effect.Effect<Habit, CategoryNotFound>
    updateHabit(userId: UserId, id: HabitId, patch: HabitPatch): Effect.Effect<Habit, HabitNotFound | CategoryNotFound>
    archiveHabit(userId: UserId, id: HabitId): Effect.Effect<void, HabitNotFound>
    requireHabit(userId: UserId, habitId: HabitId): Effect.Effect<Habit, HabitNotFound>
    listHabits(userId: UserId, options: { readonly includeArchived: boolean }): Effect.Effect<ReadonlyArray<Habit>>
    coverDay(userId: UserId, habit: Habit, day: Day): Effect.Effect<void>
    saveGroup(
      userId: UserId,
      id: GroupId | undefined,
      fields: GroupFields,
      today: Day
    ): Effect.Effect<Group, GroupNotFound | HabitNotFound | HabitInAnotherGroup>
    removeGroup(userId: UserId, id: GroupId): Effect.Effect<void, GroupNotFound>
    listGroups(userId: UserId): Effect.Effect<ReadonlyArray<Group>>
    backup(userId: UserId): Effect.Effect<CatalogueBackup>
    restore(userId: UserId, backup: CatalogueBackup): Effect.Effect<void>
  }
>()("habits/domains/catalogue/Catalogue") {
  static readonly layerNoDeps: Layer.Layer<Catalogue, never, CatalogueRepo | SecureRandom.SecureRandom> = Layer.effect(
    Catalogue,
    Effect.gen(function* () {
      const repo = yield* CatalogueRepo
      const context = yield* Effect.context<SecureRandom.SecureRandom>()

      const audit = Effect.fnUntraced(
        function* (userId: UserId, subjectId: string, change: Change) {
          const id = yield* newId(AuditId)
          const now = yield* DateTime.now

          yield* repo.insertAudit({ id, userId, subjectId, change, now })
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const requireCategory = Effect.fnUntraced(function* (userId: UserId, id: CategoryId) {
        const category = yield* repo.findCategory(userId, id).pipe(Effect.orDie)

        if (Option.isNone(category)) return yield* new CategoryNotFound({ categoryId: id })

        return category.value
      })

      const requireHabit = Effect.fn("Catalogue.requireHabit")(function* (userId: UserId, habitId: HabitId) {
        const habit = yield* repo.findHabit(userId, habitId).pipe(Effect.orDie)

        if (Option.isNone(habit)) return yield* new HabitNotFound({ habitId })

        return habit.value
      })

      const createCategory = Effect.fn("Catalogue.createCategory")(function* (userId: UserId, fields: CategoryFields) {
        const category: Category = { id: yield* newId(CategoryId), ...fields }
        const now = yield* DateTime.now

        yield* repo.insertCategory(userId, category, now).pipe(Effect.orDie)
        yield* audit(userId, category.id, { _tag: "CategoryCreated", category })

        return category
      }, Effect.provideContext(context))

      const updateCategory = Effect.fn("Catalogue.updateCategory")(function* (
        userId: UserId,
        id: CategoryId,
        fields: CategoryFields
      ) {
        yield* requireCategory(userId, id)
        const category: Category = { id, ...fields }

        yield* repo.updateCategory(userId, category).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "CategoryUpdated", category })

        return category
      })

      const listCategories = Effect.fn("Catalogue.listCategories")(function* (userId: UserId) {
        return yield* repo.listCategories(userId)
      }, Effect.orDie)

      const createHabit = Effect.fn("Catalogue.createHabit")(function* (userId: UserId, config: HabitConfig) {
        yield* requireCategory(userId, config.categoryId)
        const habit: Habit = { id: yield* newId(HabitId), ...config, archived: false }
        const now = yield* DateTime.now

        yield* repo.insertHabit(userId, habit, now).pipe(Effect.orDie)
        yield* audit(userId, habit.id, { _tag: "HabitCreated", habit })

        return habit
      }, Effect.provideContext(context))

      const updateHabit = Effect.fn("Catalogue.updateHabit")(function* (
        userId: UserId,
        id: HabitId,
        patch: HabitPatch
      ) {
        const current = yield* requireHabit(userId, id)
        const habit = applyPatch(current, patch)

        if (patch.categoryId !== undefined) yield* requireCategory(userId, patch.categoryId)

        yield* repo.updateHabit(userId, habit).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "HabitUpdated", habit })

        return habit
      })

      const archiveHabit = Effect.fn("Catalogue.archiveHabit")(function* (userId: UserId, id: HabitId) {
        yield* requireHabit(userId, id)
        const now = yield* DateTime.now

        yield* repo.archiveHabit(userId, id, now).pipe(Effect.orDie)
        yield* audit(userId, id, { _tag: "HabitArchived", habitId: id })
      })

      const listHabits = Effect.fn("Catalogue.listHabits")(function* (
        userId: UserId,
        options: { readonly includeArchived: boolean }
      ) {
        return yield* repo.listHabits(userId, options.includeArchived)
      }, Effect.orDie)

      const coverDay = Effect.fn("Catalogue.coverDay")(function* (userId: UserId, habit: Habit, day: Day) {
        const covered = covering(habit, day)

        if (Option.isNone(covered)) return

        yield* repo.updateHabit(userId, covered.value).pipe(Effect.orDie)
        yield* audit(userId, habit.id, { _tag: "HabitUpdated", habit: covered.value })
      })

      const listGroups = Effect.fn("Catalogue.listGroups")(function* (userId: UserId) {
        return yield* repo.listGroups(userId)
      }, Effect.orDie)

      const requireGroup = Effect.fnUntraced(function* (userId: UserId, id: GroupId) {
        const found = (yield* listGroups(userId)).find((group) => group.id === id)

        if (found === undefined) return yield* new GroupNotFound({ groupId: id })

        return found
      })

      const saveGroup = Effect.fn("Catalogue.saveGroup")(function* (
        userId: UserId,
        id: GroupId | undefined,
        fields: GroupFields,
        today: Day
      ) {
        const existing = id === undefined ? undefined : yield* requireGroup(userId, id)
        yield* Effect.forEach(fields.habitIds, (habitId) => requireHabit(userId, habitId), { discard: true })

        const group: Group = {
          id: existing?.id ?? (yield* newId(GroupId)),
          ...fields,
          startsOn: existing?.startsOn ?? today
        }

        const groups = yield* listGroups(userId)
        const [clash] = clashes(groups, group)

        if (clash !== undefined) return yield* new HabitInAnotherGroup(clash)
        const now = yield* DateTime.now

        yield* repo.saveGroup(userId, group, now).pipe(Effect.orDie)

        return group
      }, Effect.provideContext(context))

      const removeGroup = Effect.fn("Catalogue.removeGroup")(function* (userId: UserId, id: GroupId) {
        yield* requireGroup(userId, id)
        const now = yield* DateTime.now

        yield* repo.removeGroup(userId, id, now).pipe(Effect.orDie)
      })

      const backup = Effect.fn("Catalogue.backup")(function* (userId: UserId) {
        return yield* repo.backup(userId)
      }, Effect.orDie)

      const restore = Effect.fn("Catalogue.restore")(function* (userId: UserId, saved: CatalogueBackup) {
        yield* Effect.forEach(saved.categories, (each) => repo.insertCategory(userId, each.category, each.createdAt), {
          discard: true
        })
        yield* Effect.forEach(
          saved.habits,
          (each) =>
            Effect.andThen(
              repo.insertHabit(userId, { ...each.habit, archived: false }, each.createdAt),
              each.archivedAt === null ? Effect.void : repo.archiveHabit(userId, each.habit.id, each.archivedAt)
            ),
          { discard: true }
        )
        yield* Effect.forEach(
          saved.groups,
          (each) =>
            Effect.andThen(
              repo.saveGroup(userId, each.group, each.createdAt),
              each.removedAt === null ? Effect.void : repo.removeGroup(userId, each.group.id, each.removedAt)
            ),
          { discard: true }
        )
      }, Effect.orDie)

      return Catalogue.of({
        saveGroup,
        removeGroup,
        listGroups,
        backup,
        restore,
        createCategory,
        updateCategory,
        listCategories,
        createHabit,
        updateHabit,
        archiveHabit,
        requireHabit,
        listHabits,
        coverDay
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(CatalogueRepo.layer))
}
