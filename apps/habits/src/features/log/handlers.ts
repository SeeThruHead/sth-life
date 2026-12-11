import * as Transport from "@sth-life/framework/Transport.ts"
import { LogApi, LogTools } from "./contract.ts"
import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import { afterSuccess } from "@sth-life/framework/Live.ts"
import { DeferHabit, GetCounts, LogHabit, SyncEntries, UndoDeferral, UndoEntry, UndoLast } from "./contract.ts"
import type { PendingEntry, SyncResult } from "./contract.ts"
import { countsFor, deferTap, logTap, undeferTap, undoEntry as retract, undoLastTap } from "./steps.ts"

export { historyDays } from "./steps.ts"

export const logHabit = Handler.make(LogHabit, logTap)

export const undoEntry = Handler.make(UndoEntry, retract)

export const undoLast = Handler.make(UndoLast, undoLastTap)

export const deferHabit = Handler.make(DeferHabit, deferTap)

export const undoDeferral = Handler.make(UndoDeferral, undeferTap)

export const getCounts = Handler.make(GetCounts, countsFor)

const outcome = <E extends { readonly _tag: string }, R>(entry: PendingEntry, attempt: Effect.Effect<unknown, E, R>) =>
  attempt.pipe(
    Effect.as<SyncResult>({ entryId: entry.entryId, applied: true, reason: null }),
    Effect.catch((refused) =>
      Effect.succeed<SyncResult>({ entryId: entry.entryId, applied: false, reason: refused._tag })
    )
  )

const attempt = (entry: PendingEntry) => {
  if (entry._tag === "Log") return outcome(entry, logTap(entry))

  if (entry._tag === "UndoLast") return outcome(entry, undoLastTap(entry))

  if (entry._tag === "Defer") return outcome(entry, deferTap(entry))

  return outcome(entry, undeferTap(entry))
}

const applied = (entry: PendingEntry) => afterSuccess(attempt(entry))

export const syncEntries = Handler.make(
  SyncEntries,
  Effect.fnUntraced(function* (input) {
    const results = yield* Effect.forEach(input.entries, applied)
    const counts = yield* countsFor({})

    return { results, counts }
  })
)

export const LogHandlers = LogApi.toLayer({
  LogHabit: logHabit.run,
  UndoEntry: undoEntry.run,
  UndoLast: undoLast.run,
  DeferHabit: deferHabit.run,
  UndoDeferral: undoDeferral.run,
  GetCounts: getCounts.run,
  SyncEntries: syncEntries.run
})

export const LogToolHandlers = LogTools.toLayer(
  Effect.all({
    LogHabit: Transport.tool(logHabit),
    UndoEntry: Transport.tool(undoEntry),
    UndoLast: Transport.tool(undoLast),
    DeferHabit: Transport.tool(deferHabit),
    UndoDeferral: Transport.tool(undoDeferral),
    GetCounts: Transport.tool(getCounts)
  })
)
