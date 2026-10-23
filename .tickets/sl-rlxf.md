---
id: sl-rlxf
status: open
deps: [sl-wtwe]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [server]
---
# wish-farm: features, contracts, handlers and MCP tools

One contract per action with Action.command/query, steps that run on the phone and the server alike, handlers with Handler.make, registration in app/Api.ts, app/Tools.ts, app/Handlers.ts. Actions: SetPaySchedule, ChangePayAmount, AddLumpSum, RemoveLumpSum, AddExpense, ChangeExpense, EndExpense, AddWish, ChangeWish, ReorderWishes, BuyWish, DropWish, SetCashFloor, and queries GetTimeline (the ledger and funded days), GetNextPayday (what to assign on the next cheque). Every action is an MCP tool so an agent configures the planner in conversation.

## Acceptance Criteria

app/Actions.test.ts passes (every action on RPC and MCP); handler tests; a trace from the browser root span to LiveStore.commit and from Sync.Push to sqlite read for AddWish.

