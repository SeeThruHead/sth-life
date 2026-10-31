---
id: bud-hvo0
status: closed
deps: []
links: []
created: 2026-10-31T06:00:55Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Searchable category picker in the transaction editor

From Shane's YNAB reference (2026-10-31): the editor's category field becomes a searchable picker instead of a native select: type to filter, the current choice at the top, categories listed under their groups with each one's available amount (negative in clay), New Category, and Payment/Transfer and Split as actions at the bottom. It should be better than YNAB's, not a copy; shape it with Shane.

## Acceptance Criteria

Scenario: typing filters the categories, each shows its available amount, choosing one sets it, Split and Transfer are reachable from the picker; desktop and iphone; budget:check 100%; screenshots read.


## Notes

**2026-10-31T12:32:30Z**

Shane (2026-10-31): doesn't need him to shape it; it's a category list with a search bar. Build it to the description above.

**2026-10-31T13:03:05Z**

Proof. Built story first: 'Choosing a category' and 'on the phone' stories with the sample budget (four groups, overspent and funded categories, four other accounts). The editor's category field (main and every split line) is a picker: search box focused on open, categories under their group headings with each one's available amount this month (overspent in clay), the current choice ticked, Enter picks the first match, Escape closes only the picker, Split and Transfer: <open account> at the bottom (closed accounts left out); full screen on the phone with a Close button. (1) budget:check green, 100% in every suite. (2) e2e: picking.feature (typing narrows, amounts shown, Enter picks; Split and Transfer from the list) plus every scenario that picks a category, now through the picker: 94 passed in the full run, the 4 split failures (steps found lines by the old select) fixed and all 10 split and picker scenarios passing on desktop and iphone. (3) Sheets read: ~/tmp/ralph/bud-27dj/bud-hvo0/{desktop,phone}-1-picker.png, desktop-2-picker-open.png; the sheets caught the panel being clipped invisible by its cell (fixed) and the sheets tool shooting before plays finished (now waits for Storybook's render phase).
