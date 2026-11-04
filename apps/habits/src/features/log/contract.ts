import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Schema } from "effect"
import { HabitNotFound } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { DayCount } from "@sth-life/habits-domain/tracking/DayCount.ts"
import { CantDefer, Deferral, DeferredDay, NothingDeferred } from "@sth-life/habits-domain/tracking/Deferral.ts"
import {
  DayFull,
  Entry,
  EntryNotFound,
  FutureDay,
  NotUndoable,
  NothingToUndo
} from "@sth-life/habits-domain/tracking/Entry.ts"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "@sth-life/habits-domain/Ids.ts"

const Stamp = {
  entryId: Schema.optionalKey(EntryId),
  occurredAt: Schema.optionalKey(Schema.DateTimeUtcFromString),
  deviceId: Schema.optionalKey(DeviceId)
}

export const LogHabit = Action.command("LogHabit", {
  description:
    "Log one tap of a habit for a day (today when forDay is left out). A check habit takes one tap a day, a count habit up to its target, and an avoid habit one tap a day meaning you slipped; an avoid habit with no tap counts as an avoided day. Taps past that limit fail with DayFull. Callers that retry pass their own entryId so a repeat is recorded once.",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Entry,
  error: Schema.Union([HabitNotFound, FutureDay, DayFull])
})

export const UndoEntry = Action.command("UndoEntry", {
  description: "Undo a specific earlier entry by recording a retraction that points at it.",
  input: { retracts: EntryId, ...Stamp },
  success: Entry,
  error: Schema.Union([EntryNotFound, NotUndoable])
})

export const UndoLast = Action.command("UndoLast", {
  description: "Undo the most recent tap of a habit on a day (today when forDay is left out).",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Entry,
  error: Schema.Union([HabitNotFound, NothingToUndo])
})

export const DeferHabit = Action.command("DeferHabit", {
  description:
    "Put off a habit that is due today: today stops counting against it, and the week's plan moves its session to another day later this week that still keeps its rest days. In a group, today's session is handed to the group's next habit not yet put off today (it trades days with that habit's next session, or takes today if it has none this week); putting off the last one puts every deferral in the group back, so today returns to the habit first planned for it. Only for a do habit asked for today and not yet done; refused with CantDefer (and its reason) when it isn't due today, is already done or put off, or no later day this week fits. Returns what was recorded: the deferral, or the deferrals taken back. Callers that retry pass their own entryId.",
  input: { habitId: HabitId, ...Stamp },
  success: Schema.Array(Deferral),
  error: Schema.Union([HabitNotFound, CantDefer])
})

export const UndoDeferral = Action.command("UndoDeferral", {
  description: "Take back putting off a habit on a day (today when forDay is left out), so that day is due again.",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Deferral,
  error: Schema.Union([HabitNotFound, NothingDeferred])
})

export const Counts = Schema.Struct({
  today: Day,
  from: Day,
  to: Day,
  counts: Schema.Array(DayCount),
  deferred: Schema.optionalKey(Schema.Array(DeferredDay))
})
export type Counts = typeof Counts.Type

export const GetCounts = Action.query("GetCounts", {
  description:
    "Taps per habit per day between from and to (inclusive). Defaults to the last 26 weeks up to today. Retracted taps are not counted.",
  input: { from: Schema.optionalKey(Day), to: Schema.optionalKey(Day) },
  success: Counts,
  error: Schema.Never
})

const Recorded = {
  entryId: EntryId,
  habitId: HabitId,
  forDay: Day,
  occurredAt: Schema.DateTimeUtcFromString,
  deviceId: DeviceId
}

export const PendingEntry = Schema.Union([
  Schema.TaggedStruct("Log", Recorded),
  Schema.TaggedStruct("UndoLast", Recorded),
  Schema.TaggedStruct("Defer", Recorded),
  Schema.TaggedStruct("Undefer", Recorded)
])
export type PendingEntry = typeof PendingEntry.Type

export const SyncResult = Schema.Struct({
  entryId: EntryId,
  applied: Schema.Boolean,
  reason: Schema.NullOr(Schema.String)
})
export type SyncResult = typeof SyncResult.Type

export const SyncEntries = Action.command("SyncEntries", {
  description:
    "Send the taps (Log), undos (UndoLast), deferrals (Defer) and taken-back deferrals (Undefer) a device recorded, possibly while offline, in the order they happened. Each is applied once: an entryId the server already has is ignored. An entry the server refuses (a full day, a future day, nothing to undo, an archived habit) is reported with its reason and dropped. Returns what happened to each entry and the counts afterwards.",
  input: { entries: Schema.Array(PendingEntry) },
  success: Schema.Struct({ results: Schema.Array(SyncResult), counts: Counts }),
  error: Schema.Never
})

export const LogApi = RpcGroup.make(
  LogHabit.rpc,
  UndoEntry.rpc,
  UndoLast.rpc,
  DeferHabit.rpc,
  UndoDeferral.rpc,
  GetCounts.rpc,
  SyncEntries.rpc
)

export const LogTools = Toolkit.make(
  LogHabit.tool,
  UndoEntry.tool,
  UndoLast.tool,
  DeferHabit.tool,
  UndoDeferral.tool,
  GetCounts.tool
)
