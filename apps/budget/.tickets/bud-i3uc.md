---
id: bud-i3uc
status: open
deps: []
links: []
created: 2026-10-31T17:52:08Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Enter a transaction from the keyboard alone

Shane (2026-10-31): Cmd+N starts a transaction dated today with the cursor in payee; type payee, Tab, type category (Tab takes the top match), Tab, memo, Tab, amount, Shift+Enter saves. Chrome keeps Cmd+N for a new window, so plain N (outside a field) starts one too, and Cmd+N where the browser passes it.

## Acceptance Criteria

e2e on desktop does the whole entry without the mouse and the transaction is in the register; story for the focus order.

