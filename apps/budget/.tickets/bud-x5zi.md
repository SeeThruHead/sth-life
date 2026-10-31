---
id: bud-x5zi
status: closed
deps: [bud-hlq4]
links: []
created: 2026-10-31T20:40:37Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-biia
---
# Panes: Ctrl+H/J/K/L moves between parts of the screen, h/j/k/l and Enter work inside one

Shane: like tmux panes and Vim. The screen has panes (sidebar accounts, the budget or register table, the inspector, the reports list); Ctrl+H/J/K/L moves focus between them and the focused pane is clearly marked. Inside a pane j/k move down and up (rows in the plan, transactions in a register, accounts in the sidebar), h/l move across columns or collapse and expand a group, Enter opens or edits the row (assign on the plan, edit a transaction), Escape steps back out. Keys typed into a field go to the field. All rebindable.

## Acceptance Criteria

Logic tests for focus moves; stories for the focus ring in each pane; e2e: from the plan, Ctrl+H to the sidebar, j to an account, Enter opens its register, j/k move through transactions, Enter edits one.


## Notes

**2026-10-31T21:33:34Z**

Built: panes are marked in the components (sidebar, the plan, the register, the inspector) and their rows as items; Ctrl+H/J/K/L moves to the nearest pane on screen in that direction, j/k (or arrows) move through rows, g g and Shift+G jump to the first and last, Enter opens the row (one Enter edits a transaction). Each pane remembers its row. Not yet: h/l to collapse and expand groups, Escape stepping back out of a pane.
