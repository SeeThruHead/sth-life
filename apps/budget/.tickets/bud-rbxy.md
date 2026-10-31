---
id: bud-rbxy
status: closed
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

**2026-10-31T06:00:55Z**

Scope for this ticket: split rows read 'Split (N categories)' and collapse or expand their lines on desktop; category cells read 'Group: Category'; upcoming scheduled rows are checked against the reference. The searchable category picker moved to its own ticket (tagged needs-shane, to shape together).

**2026-10-31T06:08:41Z**

Proof. (1) budget:check green, 100% in every suite. A split row reads 'Split (N categories)' with a chevron that hides and shows its lines on desktop (kept per page in closedSplits); its lines and every category cell read 'Group: Category' with the group in a fainter ink, as do scheduled rows; Ready to Assign and transfers read as before. On the phone the split row keeps its chips. Upcoming scheduled transactions were already listed at the top under 'Scheduled (N)', dimmed, with a calendar icon and Enter, which covers the reference. The searchable category picker moved to its own ticket (needs-shane). (2) e2e 86 passed on desktop and iphone, including 'A split row says how many categories it holds, and its lines can be hidden and shown'. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-rbxy/{desktop,phone}-1-register.png and desktop-2-split-hidden.png (first run).
