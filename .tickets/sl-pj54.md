---
id: sl-pj54
status: closed
deps: []
links: []
created: 2026-10-31T03:31:32Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Light palettes: the left bar is a different cream from the page, and nav items get the browser's blue focus ring

Shane: Settings shows a different colour between the left bar and the main area, and the selected nav item has a blue ring in the default palette.


## Notes

**2026-10-31T03:31:32Z**

Fix: in every palette where the bar used the surface colour (14 of 16; YNAB's dark bar unchanged) it now uses the page background, so Settings is one colour and the Budget screen's table sits between a cream bar and the cream Monthly Summary. Nav buttons in Budget's sidebar and Wish Farm's desk shell get a focus-visible ring in the palette's accent instead of the browser's blue. Proof: budget, wish-farm and habits checks green one at a time; screenshots read: ~/tmp/ralph/bud-27dj/look/{settings-linen,budget-moss-focus}.png and Wish Farm's 'App on a desktop' sheet.
