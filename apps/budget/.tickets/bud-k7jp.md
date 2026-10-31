---
id: bud-k7jp
status: in_progress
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
