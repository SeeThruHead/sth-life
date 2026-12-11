import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { Stores } from "@sth-life/framework/Stores.ts"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import type { AuditId, UserId } from "@sth-life/habits-domain/Ids.ts"
import { Category, CategoryName } from "@sth-life/habits-domain/catalogue/Category.ts"
import type { Change } from "@sth-life/habits-domain/catalogue/Change.ts"
import { events } from "@sth-life/habits-domain/catalogue/Events.ts"
import { GroupMembers, GroupName } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Group } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import {
  changes,
  configOf,
  HabitKind,
  HabitName,
  Measure,
  PerWeek,
  RestDays,
  Slot,
  Target,
  Unit,
  Weight
} from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export class CatalogueRepoError extends Schema.TaggedError<CatalogueRepoError, { readonly brand: unique symbol }>()(
  "CatalogueRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError) => new CatalogueRepoError({ cause }))

export const CategoryRow = Schema.Struct({ id: CategoryId, name: CategoryName, hue: Hue })

export const HabitRow = Schema.Struct({
  id: HabitId,
  category_id: CategoryId,
  name: HabitName,
  kind: HabitKind,
  measure: Measure,
  target: Target,
  unit: Unit,
  per_week: PerWeek,
  rest_days: RestDays,
  slot: Slot,
  weight: Weight,
  streak: Schema.Int,
  make_up: Schema.Int,
  hue: Hue,
  tracked_since: Day,
  archived_at: Schema.NullOr(Schema.String)
})

export const toHabit = (row: typeof HabitRow.Type): Habit => ({
  id: row.id,
  categoryId: row.category_id,
  name: row.name,
  kind: row.kind,
  measure: row.measure,
  target: row.target,
  unit: row.unit,
  perWeek: row.per_week,
  restDays: row.rest_days,
  slot: row.slot,
  weight: row.weight,
  streak: row.streak === 1,
  makeUp: row.make_up === 1,
  hue: row.hue,
  trackedSince: row.tracked_since,
  archived: row.archived_at !== null
})

export const GroupRow = Schema.Struct({
  id: GroupId,
  name: GroupName,
  habit_ids: Schema.fromJsonString(GroupMembers),
  rest_days: RestDays,
  starts_on: Day
})

const toGroup = (row: typeof GroupRow.Type): Group => ({
  id: row.id,
  name: row.name,
  habitIds: row.habit_ids,
  restDays: row.rest_days,
  startsOn: row.starts_on
})

const iso = DateTime.formatIso

const Groups = Schema.Array(GroupRow)

const BackupGroups = Schema.Array(
  Schema.Struct({
    ...GroupRow.fields,
    created_at: Schema.DateTimeUtcFromString,
    removed_at: Schema.NullOr(Schema.DateTimeUtcFromString)
  })
)

const Categories = Schema.Array(CategoryRow)

const Habits = Schema.Array(HabitRow)

const categoriesWhere = (userId: UserId, where: string, bind: { readonly [key: string]: string }) =>
  Effect.flatMap(storeOf(ownStore(userId)), (store) =>
    read(
      store,
      `SELECT id, name, hue FROM catalogue_categories WHERE archived_at IS NULL ${where} ORDER BY created_at, rowid`,
      bind,
      Categories
    )
  )

const habitsWhere = (userId: UserId, where: string, bind: { readonly [key: string]: string | number }) =>
  Effect.flatMap(storeOf(ownStore(userId)), (store) =>
    read(store, `SELECT * FROM catalogue_habits WHERE 1 = 1 ${where} ORDER BY created_at, rowid`, bind, Habits)
  ).pipe(Effect.map((rows) => rows.map(toHabit)))

export type CatalogueBackup = {
  readonly categories: ReadonlyArray<{ readonly category: Category; readonly createdAt: DateTime.Utc }>
  readonly habits: ReadonlyArray<{
    readonly habit: Habit
    readonly createdAt: DateTime.Utc
    readonly archivedAt: DateTime.Utc | null
  }>
  readonly groups: ReadonlyArray<{
    readonly group: Group
    readonly createdAt: DateTime.Utc
    readonly removedAt: DateTime.Utc | null
  }>
}

const BackupCategories = Schema.Array(
  Schema.Struct({ ...CategoryRow.fields, created_at: Schema.DateTimeUtcFromString })
)

const BackupHabits = Schema.Array(
  Schema.Struct({
    ...HabitRow.fields,
    created_at: Schema.DateTimeUtcFromString,
    archived_at: Schema.NullOr(Schema.DateTimeUtcFromString)
  })
)

export class CatalogueRepo extends Context.Service<
  CatalogueRepo,
  {
    insertCategory(userId: UserId, category: Category, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    updateCategory(userId: UserId, category: Category): Effect.Effect<void, CatalogueRepoError>
    findCategory(userId: UserId, id: CategoryId): Effect.Effect<Option.Option<Category>, CatalogueRepoError>
    listCategories(userId: UserId): Effect.Effect<ReadonlyArray<Category>, CatalogueRepoError>
    insertHabit(userId: UserId, habit: Habit, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    updateHabit(userId: UserId, habit: Habit): Effect.Effect<void, CatalogueRepoError>
    archiveHabit(userId: UserId, id: HabitId, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    findHabit(userId: UserId, id: HabitId): Effect.Effect<Option.Option<Habit>, CatalogueRepoError>
    listHabits(userId: UserId, includeArchived: boolean): Effect.Effect<ReadonlyArray<Habit>, CatalogueRepoError>
    saveGroup(userId: UserId, group: Group, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    removeGroup(userId: UserId, id: GroupId, now: DateTime.Utc): Effect.Effect<void, CatalogueRepoError>
    listGroups(userId: UserId): Effect.Effect<ReadonlyArray<Group>, CatalogueRepoError>
    backup(userId: UserId): Effect.Effect<CatalogueBackup, CatalogueRepoError>
    insertAudit(entry: {
      readonly id: AuditId
      readonly userId: UserId
      readonly subjectId: string
      readonly change: Change
      readonly now: DateTime.Utc
    }): Effect.Effect<void, CatalogueRepoError>
  }
>()("habits/domains/catalogue/CatalogueRepo") {
  static readonly layer: Layer.Layer<CatalogueRepo, never, Stores> = Layer.effect(
    CatalogueRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const insertCategory = Effect.fn("CatalogueRepo.insertCategory")(
        function* (userId: UserId, category: Category, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.categoryCreated({ category, createdAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const updateCategory = Effect.fn("CatalogueRepo.updateCategory")(
        function* (userId: UserId, category: Category) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.categoryUpdated({ category }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const findCategory = Effect.fn("CatalogueRepo.findCategory")(
        function* (userId: UserId, id: CategoryId) {
          return Option.fromNullishOr((yield* categoriesWhere(userId, "AND id = $id", { id }))[0])
        },
        repoError,
        Effect.provideContext(context)
      )

      const listCategories = Effect.fn("CatalogueRepo.listCategories")(
        function* (userId: UserId) {
          return yield* categoriesWhere(userId, "", {})
        },
        repoError,
        Effect.provideContext(context)
      )

      const insertHabit = Effect.fn("CatalogueRepo.insertHabit")(
        function* (userId: UserId, habit: Habit, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.habitCreated({ habit, createdAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const findHabit = Effect.fn("CatalogueRepo.findHabit")(
        function* (userId: UserId, id: HabitId) {
          return Option.fromNullishOr((yield* habitsWhere(userId, "AND id = $id AND archived_at IS NULL", { id }))[0])
        },
        repoError,
        Effect.provideContext(context)
      )

      const updateHabit = Effect.fn("CatalogueRepo.updateHabit")(
        function* (userId: UserId, habit: Habit) {
          const store = yield* storeOf(ownStore(userId))
          const before = (yield* habitsWhere(userId, "AND id = $id", { id: habit.id }))[0]

          if (before === undefined) return
          const patch = changes(configOf(before), configOf(habit))

          yield* commit(store, events.habitUpdated({ habitId: habit.id, patch }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const archiveHabit = Effect.fn("CatalogueRepo.archiveHabit")(
        function* (userId: UserId, id: HabitId, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.habitArchived({ habitId: id, archivedAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const listHabits = Effect.fn("CatalogueRepo.listHabits")(
        function* (userId: UserId, includeArchived: boolean) {
          return yield* habitsWhere(userId, includeArchived ? "" : "AND archived_at IS NULL", {})
        },
        repoError,
        Effect.provideContext(context)
      )

      const saveGroup = Effect.fn("CatalogueRepo.saveGroup")(
        function* (userId: UserId, group: Group, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.groupSaved({ group, savedAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const removeGroup = Effect.fn("CatalogueRepo.removeGroup")(
        function* (userId: UserId, id: GroupId, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.groupRemoved({ groupId: id, removedAt: iso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const listGroups = Effect.fn("CatalogueRepo.listGroups")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT id, name, habit_ids, rest_days, starts_on FROM catalogue_groups WHERE removed_at IS NULL ORDER BY created_at, rowid",
            {},
            Groups
          )

          return rows.map(toGroup)
        },
        repoError,
        Effect.provideContext(context)
      )

      const backup = Effect.fn("CatalogueRepo.backup")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const categories = yield* read(
            store,
            "SELECT id, name, hue, created_at FROM catalogue_categories ORDER BY created_at, rowid",
            {},
            BackupCategories
          )

          const habits = yield* read(
            store,
            "SELECT * FROM catalogue_habits ORDER BY created_at, rowid",
            {},
            BackupHabits
          )

          const groups = yield* read(
            store,
            "SELECT id, name, habit_ids, rest_days, starts_on, created_at, removed_at FROM catalogue_groups ORDER BY created_at, rowid",
            {},
            BackupGroups
          )

          return {
            categories: categories.map(({ created_at, ...category }) => ({ category, createdAt: created_at })),
            habits: habits.map((row) => ({
              habit: toHabit({ ...row, archived_at: row.archived_at === null ? null : iso(row.archived_at) }),
              createdAt: row.created_at,
              archivedAt: row.archived_at
            })),
            groups: groups.map((row) => ({ group: toGroup(row), createdAt: row.created_at, removedAt: row.removed_at }))
          }
        },
        repoError,
        Effect.provideContext(context)
      )

      const insertAudit = Effect.fn("CatalogueRepo.insertAudit")(function* (_entry: {
        readonly id: AuditId
        readonly userId: UserId
        readonly subjectId: string
        readonly change: Change
        readonly now: DateTime.Utc
      }) {
        yield* Effect.void
      })

      return CatalogueRepo.of({
        insertCategory,
        updateCategory,
        findCategory,
        listCategories,
        insertHabit,
        updateHabit,
        archiveHabit,
        findHabit,
        listHabits,
        saveGroup,
        removeGroup,
        listGroups,
        backup,
        insertAudit
      })
    })
  )
}
