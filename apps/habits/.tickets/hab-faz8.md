---
id: hab-faz8
status: closed
deps: []
links: []
created: 2026-10-25T18:34:46Z
type: bug
priority: 2
assignee: Shane Keulen
---
# H1 plurals: '0 habits in 1 categories', '1 habits', and the desk Overview's 'since tracking began, 1 days' (phone Progress already says '1 day') (life-qa ~/tmp/investigations/qa-habits-wish-farm/report.md)


## Notes

**2026-10-25T18:54:54Z**

Fixed: one counted() helper in client/lib/wording.ts (tested) replaces the hand-built plurals: habits page subtitle ('1 habit in 1 category'), the desk Overview score note ('since tracking began, 1 day'), Progress and Today day counts, and rest days.
