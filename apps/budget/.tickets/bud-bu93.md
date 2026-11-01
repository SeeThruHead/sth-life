---
id: bud-bu93
status: closed
deps: []
links: []
created: 2026-11-01T02:02:47Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# New transactions entered by hand default to cleared, with a setting to change the default

A transaction typed in by the person starts cleared. Settings has a choice for the default (cleared or uncleared). Copied and scheduled transactions are not affected.


## Notes

**2026-11-01T02:48:31Z**

Default lives on the budget as v1.EnteredClearedSet (undoable, synced). RecordTransaction without cleared takes it; a transfer typed in clears the side it was typed on. Copied and scheduled transactions keep their own.
