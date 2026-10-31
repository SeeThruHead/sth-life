---
id: bud-fkxv
status: closed
deps: []
links: []
created: 2026-10-31T05:06:03Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-27dj
---
# Cover overspending from the main budget screen, the inspector and Ready to Assign

Shane (2026-10-31): covering overspending is something he uses often, and in YNAB it sits on the main surface. Today a category's available badge offers to cover it from another category (bud-4snt). Add what YNAB has around it, in our own look (his YNAB screenshots are references, not designs to copy):
- On the budget screen, when any category in the month is overspent, a bar under Ready to Assign says how many ('3 overspent categories') with a Cover button that takes them one at a time.
- The inspector for an overspent category says so ('Overspent by $25.00; cover it so the other balances can be trusted') with a Cover action.
- Covering can take the money from Ready to Assign as well as from another category (YNAB's 'Assign $25.00 more to cover overspending').
Write the Playwright scenario first (desktop and iphone), Storybook story with a play test for each new state, sheets read before commit.

## Acceptance Criteria

Scenario: with overspent categories, the budget screen shows how many and Cover walks through them; the inspector of an overspent category warns and covers it; covering from Ready to Assign brings the category to $0.00 available and lowers Ready to Assign by the same amount. Passes on desktop and iphone; budget:check 100% in every suite; screenshots of each state read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T05:06:57Z**

Shane (2026-10-31, with YNAB screenshots): in YNAB, overspending in several categories has to be covered one category at a time, which is horrific. Here Cover opens a panel listing every overspent category and the total; one source (Ready to Assign or a category) covers them all at once, a move into each overspent category. A source that holds less than the total is refused with what it has. The inspector warning and the per-category badge stay for covering one.

**2026-10-31T05:32:52Z**

Proof. (1) budget:check green, 100% in every suite. When any category in the month is overspent, a Cover button sits beside the 'N Overspent' chip and opens the Cover overspending panel: every overspent category in table order with what it's short, 'Left to cover', and a 'Cover from' list (Ready to Assign and every category with money, each with what it holds). 'Cover $X' takes what the chosen source has, up to what's left, filling the overspent categories in order (Assigning.coverMoves, a move into each); the panel stays open with what's left, and closes once nothing is. An overspent category's available badge and its inspector's new warning ('Overspent by $X. Cover it so your other balances can be trusted.' with Cover) open the same panel for that one category. The panel focuses its first control so Escape closes it. Stories: covering all from one source then another, from the inspector, and with nothing to cover from. (2) e2e 76 passed on desktop and iphone, including covering all at once from one category, a source without enough covering what it can and Ready to Assign the rest, the inspector warning covering one category from two sources, and the badge cover (now through the panel), each checked after a reload where it matters. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-fkxv/{desktop,phone}-{1-overspent,2-panel-from-fun,3-thirty-left,4-inspector-warning}.png.
