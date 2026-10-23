---
id: sl-sqf2
status: open
deps: [sl-rlxf]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
tags: [server, integration]
---
# wish-farm: import paycheques from cra-payroll JSON (the CLI stays a CLI)

ImportPaycheques action takes cra-payroll --json -t output (the per-paycheque rows) and sets the pay schedule and dated amounts from it (CPP/EI maxing out becomes an amount change from that cheque). Also accepts a plain list of dates and net amounts for when Shane knows his cheques. Document in AGENTS.md the agent workflow: run cra-payroll, pass its JSON to the tool. Fix or note the cra-payroll bug where --cpp-maxed/--ei-maxed does not change the monthly averages.

## Acceptance Criteria

Importing the 2026 table at 296k produces 24 paydays with the maxed-out amounts from the right cheque; a bad JSON shape fails with a message that names the expected shape.

