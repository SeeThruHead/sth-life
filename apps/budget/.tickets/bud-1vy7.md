---
id: bud-1vy7
status: closed
deps: [bud-rj9v]
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Cover overspending from money assigned in later months: the cover panel starts on this month and steps forward through every month you budgeted ahead, showing which month each source is in

## Design

Cover from category S in a later month F to overspent O in month M is one event that lowers S's assignment in F and raises O's in M by the same amount (v1.CoveredFromLater or two assignments in one commit, undoable together). Picker: month tabs (this month first, then each later month that holds assigned money), each source showing its month. Keyboard: Left/Right (h/l) switch months in the panel.

## Acceptance Criteria

Insurance assigned 900 in March, Fun 200 in December, November Takeout -45: the panel opens on November; stepping to December shows Fun 200; covering 45 from it: Takeout 0 in November, Fun 155 in December, Ready to Assign unchanged everywhere.

