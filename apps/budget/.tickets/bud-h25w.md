---
id: bud-h25w
status: closed
deps: []
links: []
created: 2026-10-31T17:50:25Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Cover overspending picks its source with the searchable category picker

Shane (2026-10-31, screenshot of the Cover panel): 'this sucks'. Cover from is a native select listing every category flat. Use the category picker from the transaction editor: search, categories under their groups with what each has available, Ready to Assign at the top, the ones that can cover the whole amount easy to see.

## Acceptance Criteria

Story first with the sample budget; sheets read desktop and phone; e2e covering still passes through the picker.


## Notes

**2026-10-31T17:51:21Z**

Widened with Shane's YNAB reference (2026-10-31): the category field in the row is itself the search box (type in the row and the list filters, as YNAB does; the phone keeps its full-screen search), the current choice sits at the top under Selected, Payment/Transfer is one button that opens the accounts instead of a pill per account, and Cover from uses the same picker.

**2026-10-31T18:01:27Z**

Picker part done: on desktop the category field is the search box (focus or Tab in opens the list, typing filters, Tab or Enter takes the top match and Tab moves on, Escape closes); the current choice sits under Selected; Split and the transfers are searchable rows at the bottom, no buttons (Shane). Proof: 14 transaction stories pass (aria-controls links the combobox to its list), picking and splitting e2e 38 passed on desktop and iphone, the keyboard flow driven in the sandbox (Fortinos, Tab, gro, Tab: Groceries). Cover panel next.

**2026-10-31T18:07:34Z**

Cover from now uses the same picker, opening inside the panel (inline) so the list never runs off screen or covers the Cover button: search, Ready to Assign and each category with money under its group. Proof: budget logic 117 at 100%, budget stories 29 passed, covering e2e 8 passed on desktop and iphone, screenshot in the Hamilton sandbox read.
