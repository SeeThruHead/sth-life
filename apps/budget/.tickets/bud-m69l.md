---
id: bud-m69l
status: closed
deps: []
links: []
created: 2026-10-31T17:41:50Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Auto-Assign Underfunded works whatever Ready to Assign holds

Shane (2026-10-31): Underfunded in Auto-Assign was disabled because funding it would take Ready to Assign negative. It should always be clickable and simply reduce Ready to Assign, even below zero.

## Acceptance Criteria

Story and logic test: with Ready to Assign short, Underfunded is enabled, funds every underfunded category and Ready to Assign goes negative by the shortfall.


## Notes

**2026-10-31T17:42:17Z**

Already so: Underfunded is enabled whenever a category is underfunded and takes Ready to Assign negative when it must (autoAssigned has no Ready to Assign check). Shane confirmed that is what he wants.
