---
id: sl-2mw3
status: open
deps: []
links: []
created: 2026-12-13T02:32:38Z
type: task
priority: 2
assignee: Shane Keulen
---
# Bug report: decide whether LiveStore events stay out of reports, after checking how store data reaches update in each app

From tooling-platform's agreed contract: /home/sth/tmp/investigations/tooling-platform/plan-bug-replay.md section 4; brief: /home/sth/tmp/investigations/bug-report/brief.html


## Notes

**2026-12-13T02:44:42Z**

Checked all three apps: no LiveStore query subscriptions and no ports. Store data reaches update only as messages. Habits: subscription on LocalStore.changes (void ping, debounced 40 ms) reads the store in the stream and sends StoreChanged with the whole catalogue, counts and boards; LoadAll reads into Loaded/LoadedOffline. Budget: subscription sends an empty StoreChanged ping, update answers with the ReadBudget command, whose BudgetRead/Changed messages carry the data. Wish Farm: the UI reads nothing from LiveStore (plan comes from the server RPC into Loaded); only ConnectionChanged comes from LocalStore. Finding: a report can leave LiveStore events out and still replay exactly; the message log holds every value update saw, and the replay spike (sl-eotc) replayed a StoreChanged exactly. Cost: a report cannot explain why the store produced a value (event, materializer or sync bugs), and the store-read messages are most of a log's size and of what redaction walks. Write-up: ~/tmp/investigations/bug-report/replay-spike.html.
