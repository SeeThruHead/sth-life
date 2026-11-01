---
id: bud-o7ou
status: open
deps: []
links: []
created: 2026-11-01T07:04:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-hdm9
---
# The YNAB copy links each YNAB credit card to its payment category, so credit overspending and payments match YNAB

The copy skips YNAB's Credit Card Payments group and never records CardOpened, so a copied card behaves like a cash account (credit overspending would come out of Ready to Assign, unlike YNAB). Shane's YNAB has no credit card today. When one appears: copy the payment category (same name) and record CardOpened for the account; the audit then compares the payment categories too.

