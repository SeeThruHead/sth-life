---
id: bud-9i36
status: open
deps: []
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-hdm9
---
# Opening a credit card account makes its payment category in a Credit Card Payments group, and an existing balance is debt, not money taken from Ready to Assign

## Design

Configuration: a card account opened (or copied) gets a category in the 'Credit Card Payments' group (made once), named after the card, recorded with v1.PaymentCategoryLinked {accountId, categoryId}. Transactions: v1.CardOpened {accountId, paymentCategoryId} keeps the link in the transactions domain (transactions_cards), so the rollup knows which account is a card without reading configuration. The card's starting balance is placement None: a debt carried in, not spending; the payment category shows it as needed.

## Acceptance Criteria

Opening Visa with -500.00 makes 'Visa' under Credit Card Payments; Ready to Assign is unchanged; the payment category shows 500.00 needed.

