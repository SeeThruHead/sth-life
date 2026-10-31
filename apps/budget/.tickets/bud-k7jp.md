---
id: bud-k7jp
status: closed
deps: []
links: []
created: 2026-10-31T17:41:49Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Cmd+Z undoes and Cmd+Shift+Z redoes the last action, anywhere in the app

Shane (2026-10-31): Command Z should undo, Command Shift Z should redo any action. Ctrl on other systems. Not while typing in a field (the field's own undo wins).

## Acceptance Criteria

Story and e2e: an assignment changed, Cmd+Z puts it back, Cmd+Shift+Z redoes it, on the budget and in a register; typing in a field keeps the browser's own undo.


## Notes

**2026-10-31T17:52:53Z**

Shane (2026-10-31): unlimited undo and redo is a must; Cmd+Z and Cmd+Shift+Z. The Undo/Redo buttons on the budget and in the registers are drawn but do nothing yet; build the history itself (each action recorded with what reverses it), then the keys.

**2026-10-31T19:14:21Z**

Design (Shane 2026-10-31: event sourced, so undo comes from the events; only my own actions, only from the client; add split events for merges). Each client action runs inside Live.reversible: before each event commits, the app's reverse reads the store and gives the events that put it back (prior value, or the opposite event). Undo commits those, recording their reverse as the redo. New events where nothing existing reverses: AccountRemoved, CategoryRestored, TransactionsRestored, TransactionUnapproved, ReconcileReverted, CategorySplit, PayeesSplit, ScheduledUnentered.
