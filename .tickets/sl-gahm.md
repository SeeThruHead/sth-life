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

