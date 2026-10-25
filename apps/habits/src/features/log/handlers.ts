import * as Transport from "@sth-life/framework/Transport.ts"
import { LogApi, LogTools } from "./contract.ts"
import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import { afterSuccess } from "@sth-life/framework/Live.ts"
import { GetCounts, LogHabit, SyncEntries, UndoEntry, UndoLast } from "./contract.ts"
import type { PendingEntry, SyncResult } from "./contract.ts"
import { countsFor, logTap, undoEntry as retract, undoLastTap } from "./steps.ts"

export { historyDays } from "./steps.ts"

export const logHabit = Handler.make(LogHabit, logTap)

export const undoEntry = Handler.make(UndoEntry, retract)

export const undoLast = Handler.make(UndoLast, undoLastTap)

export const getCounts = Handler.make(GetCounts, countsFor)

const outcome = <E extends { readonly _tag: string }, R>(entry: PendingEntry, attempt: Effect.Effect<unknown, E, R>) =>
  attempt.pipe(
    Effect.as<SyncResult>({ entryId: entry.entryId, applied: true, reason: null }),
    Effect.catch((refused) =>
      Effect.succeed<SyncResult>({ entryId: entry.entryId, applied: false, reason: refused._tag })
    )
  )

const applied = (entry: PendingEntry) =>
  afterSuccess(entry._tag === "Log" ? outcome(entry, logTap(entry)) : outcome(entry, undoLastTap(entry)))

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
  GetCounts: getCounts.run,
  SyncEntries: syncEntries.run
})

export const LogToolHandlers = LogTools.toLayer(
  Effect.all({
    LogHabit: Transport.tool(logHabit),
    UndoEntry: Transport.tool(undoEntry),
    UndoLast: Transport.tool(undoLast),
    GetCounts: Transport.tool(getCounts)
  })
)
