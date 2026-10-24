import { Schema } from "effect"
import * as Backup from "@sth-life/framework/Backup.ts"

const Instant = Schema.DateTimeUtcFromString

const PreferencesV1 = Schema.Struct({
  timeZone: Schema.String,
  dayCutoffHour: Schema.Int,
  appearance: Schema.Struct({ look: Schema.String, palette: Schema.String, mode: Schema.String }),
  away: Schema.Boolean,
  awayShare: Schema.Int,
  reminders: Schema.Array(Schema.Struct({ slot: Schema.String, on: Schema.Boolean, minute: Schema.Int }))
})

const CategoryV1 = Schema.Struct({ id: Schema.String, name: Schema.String, hue: Schema.String, createdAt: Instant })

const HabitV1 = Schema.Struct({
  id: Schema.String,
  categoryId: Schema.String,
  name: Schema.String,
  kind: Schema.String,
  measure: Schema.String,
  target: Schema.Int,
  unit: Schema.String,
  perWeek: Schema.Int,
  restDays: Schema.Int,
  slot: Schema.String,
  weight: Schema.Int,
  streak: Schema.Boolean,
  makeUp: Schema.Boolean,
  hue: Schema.String,
  trackedSince: Schema.String,
  createdAt: Instant,
  archivedAt: Schema.NullOr(Instant)
})

const EntryV1 = Schema.Struct({
  id: Schema.String,
  habitId: Schema.String,
  kind: Schema.String,
  forDay: Schema.String,
  occurredAt: Instant,
  deviceId: Schema.String,
  retracts: Schema.NullOr(Schema.String),
  recordedAt: Instant
})

const BoardV1 = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  tiles: Schema.Array(Schema.Struct({ key: Schema.String, kind: Schema.String, span: Schema.Int, ref: Schema.String })),
  createdAt: Instant,
  updatedAt: Instant
})

export const HabitsBackupV1 = Schema.Struct({
  preferences: PreferencesV1,
  categories: Schema.Array(CategoryV1),
  habits: Schema.Array(HabitV1),
  entries: Schema.Array(EntryV1),
  boards: Schema.Array(BoardV1)
})

const GroupV2 = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  habitIds: Schema.Array(Schema.String),
  restDays: Schema.Int,
  startsOn: Schema.String,
  createdAt: Instant,
  removedAt: Schema.NullOr(Instant)
})

export const HabitsBackupV2 = Schema.Struct({ ...HabitsBackupV1.fields, groups: Schema.Array(GroupV2) })

export type HabitsBackup = typeof HabitsBackupV2.Type

export const habitsBackup = Backup.format("habits", HabitsBackupV1).next(HabitsBackupV2, (v1) => ({
  ...v1,
  groups: []
}))
