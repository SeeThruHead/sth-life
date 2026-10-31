---
id: bud-i3uc
status: open
deps: [bud-hlq4]
links: [bud-biia]
created: 2026-10-31T17:52:08Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Enter a transaction from the keyboard alone

Shane (2026-10-31): Cmd+N starts a transaction dated today with the cursor in payee; type payee, Tab, type category (Tab takes the top match), Tab, memo, Tab, amount, Shift+Enter saves. Chrome keeps Cmd+N for a new window, so plain N (outside a field) starts one too, and Cmd+N where the browser passes it.

## Acceptance Criteria

e2e on desktop does the whole entry without the mouse and the transaction is in the register; story for the focus order.


## Notes

**2026-10-31T20:40:44Z**

Shane (2026-10-31): also editing an existing row inline: Tab moves through date, payee, category, memo, outflow, inflow without the browser's own tab order leaving the row, Shift+Enter saves from any field. Keys come from the keymap (bud-hlq4).
