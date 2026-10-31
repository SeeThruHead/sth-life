---
id: bud-sn7a
status: closed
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

**2026-10-31T13:30:59Z**

Proof. Every story (81) shot at 1440x900 and 393x852 and read (~/tmp/ralph/bud-27dj/bud-sn7a/before, after). Same-colour spots found and fixed: column heading rows of the budget table, register and income vs expense sat on the same colour as the toolbar and rows (now the empty band in every palette); the selected filter chip (All) was the plainest chip (now filled sage); Spending's Donut/Bars and Flip debt changed only their outline when on (now filled sage); the report month strip's selected month was beige on beige (now sage tint and sage text); the four reports floated on the page background (now each on a surface card with a line); income vs expense Income/Expenses section rows matched the body (now banded) and its frozen name column had no edge; the phone tab bar marked the active tab only by text colour (now a sage pill). Left as they were, already distinct: settings cards, inspector, menus, popovers, split chips, the phone register's Scheduled band. (1) budget:check green, 100% in every suite. (2) e2e 98 passed on desktop and iphone. (3) After shots read.
