---
id: bud-rbxy
status: open
deps: []
links: []
created: 2026-10-31T05:50:24Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Register matches YNAB's desktop register: split rows that collapse, upcoming scheduled rows, group-prefixed categories

Shane's YNAB desktop register screenshot (2026-10-31) as reference:
- A split row reads 'Split (Multiple Categories)...' with a chevron that collapses or expands its lines; each line shows 'Group: Category' indented, with its amount in the outflow or inflow column.
- Upcoming scheduled transactions are listed at the top of the register, dimmed, with a repeat icon, dated in the future, above today's entries.
- Category cells read 'Group: Category' (for example 'Fixed Bills - Monthly: Rent').
Our split rows (bud-wtkt) already list their lines under the row; this is the polish to match.

## Acceptance Criteria

Scenario: a split row collapses and expands its lines; upcoming scheduled transactions show dimmed at the top; categories read 'Group: Category'. Passes on desktop and iphone; budget:check 100%; screenshots read.


## Notes

**2026-10-31T05:51:00Z**

More of Shane's YNAB desktop references (2026-10-31): (1) The category picker in the editor is a searchable dropdown: 'New Category' at the top, a 'Selected' section with the current choice, 'Suggested' categories with their group in grey and each one's available amount (negative in red), and 'Payment/Transfer' and 'Split' buttons at the bottom. (2) Editing a split: the first row shows 'Split (Multiple Categories)...' in the category; each split line has a remove (minus) button at the left, its own payee, category, memo, outflow and inflow, lined up with the columns; 'Add another split' under the lines, and 'Amount remaining to assign' with the remaining outflow and inflow under their columns; Cancel, Save, Save and add another.
