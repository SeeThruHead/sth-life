---
id: hab-8gel
status: closed
deps: []
links: []
created: 2026-10-26T15:17:20Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# Defer a habit for today: swipe it away and the week's plan moves the session to another day

Shane: assigned the gym today, still sore from Saturday. Wants to say 'not today' without being penalised, and have the rules land the session on another day this week (not necessarily tomorrow). Swipe a row on Today; it goes pale red and says Deferred.

## Design

Deferral is its own tracking event (v1.DeferralRecorded, table tracking_deferrals, withdraws like a retraction). Plan re-picks the deferred week's remaining sessions after the deferred day, seeded, respecting rest days and group spacing. Judgement gains Deferred (no streak break, no score). Only today, only an asked do-habit not yet met, and only when a later day in the week fits; otherwise refused with NoDayLeft. Hold a deferred row to withdraw. Works offline through the pending queue.

## Acceptance Criteria

Swipe left on today's gym row: row turns pale red, says Deferred and the new day; streak and score unchanged; the session shows on the new day. Hold undoes it. Defer on the last fitting day is refused. MCP DeferHabit does the same.


## Notes

**2026-10-26T15:30:22Z**

Built: Plan re-picks a deferred week's remaining sessions after the deferred day (seeded, rest days and group spacing kept); Judgement Deferred {next}; tracking_deferrals table + v1.DeferralRecorded (withdraws like a retraction); DeferHabit/UndoDeferral actions (RPC+MCP) and Defer/Undefer in SyncEntries; Counts.deferred (optional key); Today: swipe a row left today to defer, pale red row says Deferred and 'Moved to <day>', hold takes it back. Not yet: deferrals are not in the backup format (a restore loses them and the day reads as missed); needs a HabitsBackupV3.

**2026-10-26T15:45:18Z**

Shane: don't show which day it moved to; a refused swipe must say why. Deferred has no next day now; the row says 'Moved to another day this week'. CantDefer carries a reason (Avoided, AlreadyDeferred, Done, NotDue, NoDayLeft) with its own message, shown through a new Refused message that sets the notice without the reload that clears it. QA on the local stack: swipe defers, survives reload, hold takes it back, swiping a daily habit shows 'There's no other day left this week to move it to'. Backup follow-up: hab-c6ii.
