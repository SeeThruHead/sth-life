---
id: sl-gxg4
status: closed
deps: [sl-momp]
links: []
created: 2026-10-24T15:45:46Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-uiog
---
# Habits export format v1 (preferences, categories, habits, every tap, undo and slip, boards) with export and import; import rebuilds the data as habits' own LiveStore events; round-trip test


## Notes

**2026-10-25T16:11:13Z**

Verified 2026-10-25: done in a647986 and 40ab6e7 (backup format v1, ExportData/ImportData over RPC and MCP, Settings Backup section, round-trip test in features/backup/handlers.test.ts). sl-momp's mechanism it uses is in 857e4ab and belongs to life-architect. Closing.
