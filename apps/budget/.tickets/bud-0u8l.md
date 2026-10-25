---
id: bud-0u8l
status: closed
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Rewrite the budget UI in FoldKit: looks like Wish Farm, dense like YNAB

Decided 2026-10-25: budget is the proper YNAB alternative and its UI is FoldKit, not React and Mantine. It shares Wish Farm's look (palettes, type, cards, shell, sticky toolbars, phone layout) but is dense: a budget screen shows a whole month of categories at once. The copied React components are dropped, not brought in line.

## Design

Start from Wish Farm's shell and components (framework controls such as Stepper already live in packages/framework). Density is a style choice on the same components (tighter rows, tabular numbers), not a second design system.


## Notes

**2026-10-25T14:26:58Z**

Building from scratch (not moved): pure rules in domains (Funding, Assigning, BudgetMonth, configuration/Category), page state in client/pages/budget, components in client/components/budget with stories. Stage 1 done: budget table (groups, rows, status, progress, badge, assigned cell with +-*/ math, rename/add/activity/move-money popovers, selection with shift ranges, collapse).

**2026-10-25T14:47:14Z**

Stage 2 done: month header (step months, Ready to Assign breakdown, Assign menu with auto-assign and resets), quick filters, category search, add group, undo/redo buttons, and the inspector (monthly summary, selection totals, target view/editor for all four kinds, auto-assign for a selection, notes). Ready to Assign is now derived: left over + inflows - assigned.

**2026-10-25T14:56:31Z**

Stage 3 done: sidebar (budget name, Budget and All Accounts links, cash/tracking/closed account groups with balances, Settings), the add-account modal (name and a signed starting balance), the account and transaction models (an explicit assignment: category, Ready to Assign, transfer, or none), and a layout story that navigates between pages.

**2026-10-25T15:13:09Z**

Stage 4 done: account register (header with cleared + uncleared = working balance, Reconcile, toolbar with add/undo/redo/search, rows with flags, needs-a-category pill, transfers, cleared/reconciled icons), selection with shift ranges and cmd/ctrl toggles, inline add/edit with date check, payee list with transfers, category select, outflow/inflow with +-*/, Save / Save and add another, Enter/Escape, and the right-click menu (cleared, uncleared, duplicate, flag, categorize, memo, move, delete). All Accounts shows every account.

**2026-10-25T15:20:52Z**

Stage 5 done: drag and drop to reorder categories (before another, or to the top of a group) and groups (groups fold while one is dragged), and the loading skeleton. Not built, on purpose: the date range picker, which legacy only had in Storybook for future reports (bud-tsu6).

**2026-10-25T16:08:26Z**

Not done: at phone width (390px) the inspector overlays the budget table and the sidebar fills the screen beside the budget and register (screens in ~/tmp/investigations/budget-foldkit/phone). The ticket asks for Wish Farm's phone layout. Remaining: phone layout for the budget screen, register and account navigation, with stories at phone width.

**2026-10-25T16:18:03Z**

Shane's report, right-click menu in the top-left corner: the Right-click menu story scripted its right-clicks with no coordinates (0,0), so every menu it opened sat in the corner. A real click was always placed at the cursor (checked in Chromium and WebKit). The story now right-clicks at a real point on the row and asserts the menu opens exactly there.

**2026-10-25T16:48:51Z**

Phone layout and QA's B1-B4 (life-qa report ~/tmp/investigations/bud-0u8l/bugs.md):
- Phone: bottom tabs (Budget, Accounts, Settings) in the phone shell. Accounts shows the account list (the sidebar full width without Budget and Settings links, new destination AccountList); picking an account opens its register; tapping Accounts again returns to the list. The budget table drops Activity, the checkboxes and the status text (progress bar and Available badge carry it); tapping a category opens the inspector as a full-screen sheet with its close button. The register shows two-line rows (payee and amount; date, category and cleared) with no column header, and the editor stacks its fields. Filter chips scroll sideways; both search boxes shrink.
- B1/B3: every popover, the right-click menu and its submenus are placed by one KeepOnScreen mount: a panel below its anchor flips above when there is no room and shifts inside the window; the menu opens above the cursor near the bottom; a submenu opens on the left when the right is full. The math is pure (client/lib/placement.ts, unit tested); the DOM part is pages/place.ts.
- B2: the right-click story aims inside the visible part of the row and checks the menu lands where the placement rule says.
- B4: the name keeps its width up to two thirds of the column, the target icon never shrinks, the status text takes the rest and truncates.
Stories: Budget screen on a phone (and empty), popovers stay inside the window (desk and phone), On a phone: tabs, accounts and the register.

**2026-10-25T17:16:49Z**

QA re-verify fixes (B2, B4, B5, B6): B5, under about 1060px of budget area (the container, not the window) the inspector stops being a fixed column and opens as an overlay on the right only while categories are selected, so names keep their width at 960-1280 with the sidebar. B4, the popover wrapper around a category name can shrink, so the name truncates instead of pushing the target icon over the status. B2, placement and the story both measure the window with innerWidth/innerHeight, which don't change when a horizontal scrollbar comes and goes (that was the 16px). B6, phone stories are centred. budget--edges also checks no category name is under 20px wide.

**2026-10-25T17:27:37Z**

life-qa verified 9f40c89 (B2, B4, B5, B6 fixed). Its observation, taken: Escape now closes whatever is open (popover, menu) and, when nothing is, clears the selection, which closes the overlay inspector. The page attaches its Escape handler only when nothing else is open (escapeClears in props.ts), since FoldKit's key handler can't stop propagation.

**2026-10-25T17:35:29Z**

Closed 2026-10-25: every legacy screen built in FoldKit, the phone layout added, and life-qa's B1-B6 verified fixed; Gitea budget runs green through c345120. Wiring the screens to real data is bud-uxhn, after framework step 4.
