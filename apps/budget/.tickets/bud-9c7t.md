---
id: bud-9c7t
status: open
deps: []
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-hdm9
---
# Paying a card from a budget account spends its payment category; assigning to the payment category pays down debt you carry

## Design

A transfer from a budget account to a card takes placement Category(the card's payment category) on the budget side and None on the card side, so the payment comes out of the payment category; the reverse (card to budget account, a cash advance) puts it back. Assigning to the payment category is ordinary assigning. The payment category's 'needed' is the card's debt minus what it holds.

## Acceptance Criteria

Visa payment 120 available, pay 120 from Chequing: Visa payment 0, Visa balance 0, Chequing -120, Ready to Assign unchanged. Carrying 400: assign 100 to Visa payment, pay 100: debt 300 still needed.

