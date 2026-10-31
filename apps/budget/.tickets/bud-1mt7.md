---
id: bud-1mt7
status: closed
deps: [bud-hlq4]
links: []
created: 2026-10-31T20:40:37Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-biia
---
# Command palette on Cmd+Shift+P

Shane: like VS Code. Cmd+Shift+P opens a search over every command and every place: type net worth, Enter, you're there. Lists accounts, categories (opens it on the plan), reports, settings sections and actions (new transaction, undo, cover overspending, travel a week), each with its shortcut shown. Fuzzy match, arrow or j/k with Ctrl to move, Enter runs, Escape closes. Commands come from the keymap table so the two never disagree.

## Acceptance Criteria

Logic test for ranking; story; e2e: Cmd+Shift+P, type net, Enter shows net worth.

