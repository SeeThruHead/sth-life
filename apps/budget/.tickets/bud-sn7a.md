---
id: bud-sn7a
status: open
deps: []
links: []
created: 2026-10-31T12:33:35Z
type: task
priority: 1
assignee: Shane Keulen
parent: bud-27dj
---
# Colour pass: every surface that should stand apart has its own colour

Shane (2026-10-31): screenshots keep showing things drawn in the same colour where they should be distinct, e.g. the Income vs expense table's column heading row (CATEGORY / OCT 2026) sits on the page background, so it looks like part of the page rather than the table. Go through every screen (budget, inspector, register, editor, split page, cover panel, reports, settings, phone and desktop, light and dark) and find each place where a heading, band, card, chip, selected state or panel shares its colour with what it sits on; give each its own token from the theme. Shane sent screenshots of examples earlier in the session; find them with aihist.

## Acceptance Criteria

Sheets for every story at desktop and phone, before and after, read; each same-colour spot listed in a note with its fix; budget:check 100%; e2e green.


## Notes

**2026-10-31T12:35:23Z**

Report story sheets (~/tmp/storybook-sheets/budget/2026-10-31T12-34-48-334Z): Income vs expense column heading row on page background, table cut off at the right edge with no sign it scrolls, phone shows one month; Spending donut and legend float on the page background with no card, wide empty space; Net worth selected month band and the month arrows barely differ from the background; Balances: selected and unselected toggles (Combine, Steps, Trend, account chips) are the same green, only a thin ring marks the chosen one.
