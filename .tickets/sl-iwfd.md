---
id: sl-iwfd
status: closed
deps: []
links: []
created: 2026-10-31T16:02:03Z
type: epic
priority: 1
assignee: Shane Keulen
---
# Time travel: set the whole suite's date in a sandbox and watch what happens

Shane (2026-10-31): a debugging feature that sets the date for all of sth-life. Start a sandbox on 1 November, import his YNAB once, then pretend it is 30 November and see whether the scheduled transactions were entered; Wish Farm moves with it. Also used by tests and e2e to set the date instead of depending on when they run.

Decided with Shane: the sandbox is a separate copy (own data folder, YNAB read-only), never his real data, since YNAB can't travel and a sync would fight or leak entered transactions. Time only moves forward (events are dated; going back means a fresh sandbox). A jump runs what would have happened in between (each app's scheduled jobs run right after it). The browser shows the travelled date too.


## Notes

**2026-10-31T17:05:58Z**

Done: suite clock (sl-750h), sandbox (sl-ebl0), budget panel and banner (bud-tnsv), wish farm banner (sl-wgav); CI green on the last commit. Follow-up: sl-gahm (server-entered events reach the phone late).
