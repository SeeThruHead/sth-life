---
id: bud-fk40
status: open
deps: []
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-hdm9
---
# Card interest is recorded in the card's payment category, so it needs money assigned; a card can have its APR and minimum payment, and interest can be worked out for the statement

## Design

Interest is a card transaction categorized to the card's own payment category (an outflow), which lowers it and must be covered by assigning. The card account keeps APR and minimum payment (configuration). Estimated interest = carried balance x APR / 12, shown on the card; the bank's own interest transaction (or the YNAB copy's) is matched to it rather than recorded twice.

## Acceptance Criteria

Interest $12.34 on Visa in Visa payment: Visa payment needs $12.34 more; Ready to Assign unchanged.

