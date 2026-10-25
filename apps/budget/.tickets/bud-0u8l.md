---
id: bud-0u8l
status: open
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

