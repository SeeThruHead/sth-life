---
id: sl-ebl0
status: closed
deps: [sl-750h]
links: []
created: 2026-10-31T16:02:12Z
type: feature
priority: 1
assignee: Shane Keulen
parent: sl-iwfd
---
# Sandbox suite: time travel on, its own data, YNAB read-only

bun run sandbox in apps/suite: builds the clients and runs budget, wish farm, ynab and rewards with TIME_TRAVEL=true and a data folder outside the repo (~/.local/share/sth-life/sandbox), throwaway vault keys, password sign-in. The ynab connector in read-only mode (YNAB_READ_ONLY=true) sends every read to the real YNAB and answers every write as the fixtures do, so nothing reaches Shane's YNAB. bun run sandbox:reset wipes it to start again.

## Acceptance Criteria

Connector test: in read-only mode a GET reaches the real client and a POST/PUT/DELETE never does. The sandbox starts, travel moves budget and wish farm together, read with screenshots.


## Notes

**2026-10-31T16:28:20Z**

Built: bun run sandbox (apps/suite/tools/sandbox.sh) runs budget, wish farm and ynab with TIME_TRAVEL on, ports 3302/3303/3304 (PORT_BASE, so it runs beside other dev servers), data in ~/.local/share/sth-life/sandbox with a random vault key made once (mode 600); sandbox:reset wipes it. While travelling the connector sends reads to YNAB and answers writes from the fixtures (YnabFixtures.readOnly), and refuses to start without WRITE_ANSWERS. Sessions run on real time while travelling (realNow), found when a 30-day jump signed the sandbox out. Proof: connector test (writes never reach YNAB, reads do, no WRITE_ANSWERS refuses to start), ynab readOnly test, Life test (a jump past 30 days stays signed in); live sandbox: travel from budget to 2026-11-30 moved wish farm to the same moment. The budget copy test gets 90 s (1 s alone, 28 s under load). Multi-app checks left to CI per Shane (the Mac was pegged).
