---
id: sl-gahm
status: open
deps: []
links: []
created: 2026-10-31T16:44:13Z
type: bug
priority: 1
assignee: Shane Keulen
---
# A transaction the server enters reaches the phone only seconds later, and Safari only after a reload

Found by the time travel e2e (2026-10-31). The server records through its own LiveStore client, which pushes to the event log in the background, so a scheduled transaction the hourly job (or a time travel) enters lands in the log some seconds after the job finishes. Chromium's live pull then shows it; on WebKit (the iPhone e2e, so likely Safari on Shane's phone) it showed only after a reload. Find out whether WebKit's live pull stream delivers at all, and make server writes reach the log before the job (and a travel) answers.

## Acceptance Criteria

e2e on iphone: the server enters a schedule and the open register shows it without a reload; a travel answers only after what it entered is in the event log.


## Notes

**2026-10-31T17:30:39Z**

Also found 2026-10-31: right after logging in on a fresh browser, the budget page shows 'Start your budget' until a reload, although the server holds the copied budget (2,472 events); the first pull doesn't refresh the page. And Budget's LiveStore worker never opens its database under the Vite dev server (GetRecreateSnapshot stalls), so the sandbox serves rebuilt bundles (vite build --watch) instead of Vite HMR until that is fixed.

**2026-10-31T17:51:04Z**

Root cause found 2026-10-31: the browser store only told the page about changes to the tables an app listed, and budget and wish farm listed none, so events pulled from the server (entered schedules, a copy, another device's changes) never refreshed the page until a reload. The store now watches every table in the app's schema. The worker's blocking first sync waits 10 s instead of 3, so a fresh device opens on its budget instead of 'Start your budget' (where naming a budget created a second one). Proven: fresh-browser login shows the budget after 852 ms with no Start page and no reload.
