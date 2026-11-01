---
id: bud-epwl
status: open
deps: []
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-hdm9
---
# Spending on a card moves what the category can cover into the card's payment category; what it can't is credit overspending: the category resets next month and the card's debt grows, Ready to Assign is untouched

## Design

Lines carry the card they were spent on (transactions_lines.card_id). Per category per month: A = carried + assigned + activity. When A < 0 the shortfall is split: cash spending first (cash overspending, taken from next month's Ready to Assign as now), the rest credit overspending (only up to that month's card spending). Funded card spending = card spending - credit overspending, added to each card's payment category activity (cards in account order when several share a category). A refund on a card (inflow) moves the same amount back out of the payment category. Overspent (for next month's Ready to Assign) counts cash overspending only. Payment categories are computed after the others in a month.

## Acceptance Criteria

Groceries 500 assigned, 120 spent on Visa: Groceries 380, Visa payment 120. Groceries 100 assigned, 150 on Visa: Groceries -50 (credit), Visa payment 100, next month Groceries 0 and Ready to Assign unchanged, Visa needs 150. 30 cash + 50 card on a 60 category: 20 credit overspending, 30 moved... (cash first). Refund 40 on Visa to Groceries: Groceries +40, Visa payment -40.

