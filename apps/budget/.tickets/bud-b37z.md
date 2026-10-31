---
id: bud-b37z
status: closed
deps: []
links: []
created: 2026-10-31T03:17:06Z
type: bug
priority: 1
assignee: Shane Keulen
parent: bud-27dj
---
# Hiding a category failed on the iPhone in CI

The rename field saved when it lost focus, so tapping Hide could close the popover before the tap landed (the deploy's end-to-end run failed on 'Hiding a category and showing it again' on iphone).


## Notes

**2026-10-31T03:17:06Z**

Fix: the rename field no longer saves on blur; the popover has Cancel and OK beside Hide, as in YNAB, and Enter still saves. Proof: renaming, hiding and adding-category scenarios pass on desktop and iphone; budget:check green; screenshots read: ~/tmp/ralph/bud-27dj/bud-0hku/{phone,desktop}-1-renaming.png.
