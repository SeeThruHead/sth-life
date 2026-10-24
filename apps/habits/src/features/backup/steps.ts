import { DateTime, Effect, Schema } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { BackupUnreadable } from "@sth-life/framework/Backup.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { Category } from "../../domains/catalogue/Category.ts"
import { Group } from "../../domains/catalogue/Group.ts"
import { Habit } from "../../domains/catalogue/Habit.ts"
import { Board } from "../../domains/dashboards/Board.ts"
import { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { PreferencesPatch } from "../../domains/identity/Preferences.ts"
import { Entry } from "../../domains/tracking/Entry.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import { AccountNotEmpty } from "./contract.ts"
import type { ExportData, ImportData } from "./contract.ts"
import { habitsBackup } from "./format.ts"
import type { HabitsBackup } from "./format.ts"

const services = Effect.gen(function* () {
  const actor = yield* Actor

  return {
    userId: actor.userId,
    identity: yield* Identity,
    catalogue: yield* Catalogue,
    tracking: yield* Tracking,
    dashboards: yield* Dashboards
  }
})

export const exportData = Effect.fnUntraced(function* (input: Action.Input<typeof ExportData>) {
  const { userId, identity, catalogue, tracking, dashboards } = yield* services
  const profile = yield* identity.profile(userId)
  const saved = yield* catalogue.backup(userId)
  const entries = yield* tracking.backup(userId)
  const boards = yield* dashboards.backup(userId)
  const data: HabitsBackup = {
    preferences: profile.preferences,
    categories: saved.categories.map(({ category, createdAt }) => ({ ...category, createdAt })),
    habits: saved.habits.map(({ habit: { archived: _archived, ...habit }, createdAt, archivedAt }) => ({
      ...habit,
      createdAt,
      archivedAt
    })),
    entries: entries.map(({ entry, recordedAt }) => ({ ...entry, recordedAt })),
    boards: boards.map(({ board, createdAt, updatedAt }) => ({ ...board, createdAt, updatedAt })),
    groups: saved.groups.map(({ group, createdAt, removedAt }) => ({ ...group, createdAt, removedAt }))
  }

  return {
    file: yield* habitsBackup.write(data, DateTime.formatIso(yield* DateTime.now), {
      readable: input.readable === true
    })
  }
})

const unfit = () => new BackupUnreadable({ reason: "That backup's contents don't fit this version of habits" })

const fit = <A, I>(schema: Schema.Codec<A, I>, value: unknown) =>
  Schema.decodeUnknownEffect(schema)(value).pipe(Effect.mapError(unfit))

const domainOf = Effect.fnUntraced(function* (data: HabitsBackup) {
  return {
    preferences: yield* fit(PreferencesPatch, data.preferences),
    catalogue: {
      categories: yield* Effect.forEach(data.categories, ({ createdAt, ...category }) =>
        Effect.map(fit(Category, category), (decoded) => ({ category: decoded, createdAt }))
      ),
      habits: yield* Effect.forEach(data.habits, ({ createdAt, archivedAt, ...habit }) =>
        Effect.map(fit(Habit, { ...habit, archived: archivedAt !== null }), (decoded) => ({
          habit: decoded,
          createdAt,
          archivedAt
        }))
      ),
      groups: yield* Effect.forEach(data.groups, ({ createdAt, removedAt, ...group }) =>
        Effect.map(fit(Group, group), (decoded) => ({ group: decoded, createdAt, removedAt }))
      )
    },
    entries: yield* Effect.forEach(data.entries, ({ recordedAt, ...entry }) =>
      Effect.map(fit(Entry, { ...entry, occurredAt: DateTime.formatIso(entry.occurredAt) }), (decoded) => ({
        entry: decoded,
        recordedAt
      }))
    ),
    boards: yield* Effect.forEach(data.boards, ({ createdAt, updatedAt, ...board }) =>
      Effect.map(fit(Board, board), (decoded) => ({ board: decoded, createdAt, updatedAt }))
    )
  }
})

export const readBackup = Effect.fnUntraced(function* (input: Action.Input<typeof ImportData>) {
  return yield* domainOf(yield* habitsBackup.read(input.file))
})

export const importData = Effect.fnUntraced(function* (
  _input: Action.Input<typeof ImportData>,
  restored: Effect.Success<ReturnType<typeof readBackup>>
) {
  const { userId, identity, catalogue, tracking, dashboards } = yield* services
  const existing = yield* catalogue.backup(userId)
  const logged = yield* tracking.backup(userId)
  if (existing.habits.length + existing.categories.length + logged.length > 0) return yield* new AccountNotEmpty()

  yield* identity.updatePreferences(userId, restored.preferences)
  yield* catalogue.restore(userId, restored.catalogue)
  yield* tracking.restore(userId, restored.entries)
  yield* dashboards.restore(userId, restored.boards)

  return {
    categories: restored.catalogue.categories.length,
    habits: restored.catalogue.habits.length,
    entries: restored.entries.length,
    boards: restored.boards.length
  }
})
