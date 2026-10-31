---
id: sl-p2ln
status: closed
deps: []
links: []
created: 2026-10-31T01:46:38Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Select chevrons sit too close to the right edge

Native selects draw the browser chevron against the right border. The shared Select and Budget's register pickers now draw their own chevron 12px in, with room for it in the padding.


## Notes

**2026-10-31T01:46:38Z**

Proof: budget:check and wish-farm:check green at 100%; Budget e2e 36 passed; sheets read: Budget target editor (phone), Wish Farm setup 'spent from YNAB' (desktop, phone, touch), and the register editor's category and flag pickers in ~/tmp/ralph/bud-27dj/bud-c8e0/*-2-flagging.png.
