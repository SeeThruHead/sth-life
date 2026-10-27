---
id: sl-2foe
status: closed
deps: [sl-astx, sl-ixf9]
links: []
created: 2026-10-27T19:22:43Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# A YNAB purchase tagged '#wf <words>' closes the matching wish as bought, and the wish repays the category that paid until it is even

Memo '#wf' (or '#wishfarm') followed by words; the open wish whose name contains every word (case and punctuation ignored) is the match. Split lines are read on their own. A matched wish closes as bought on the transaction's date. What was paid from another category beyond what the wish had saved is owed to that category; until repaid, the wish's share of each payday is a target on that category instead of the next wish. A refunded or deleted transaction reopens the wish and drops the debt: each refresh recomputes from what YNAB holds. No match, or more than one, shows as 'tagged, not matched' on the plan with a list of open wishes to pick; the pick is remembered per transaction. Never guess from amount or date.


## Notes

**2026-10-27T20:04:22Z**

Built as designed with Shane: '#wf <words>' (or #wishfarm) in a YNAB memo; words match the open fixed-cost wish whose name holds each word by the start of a word; none or several -> unmatched until PickPurchase (plan page dropdown or agent). Lines for a wish sum, refunds net off, deleted/transfers ignored; recomputed every refresh. Matched wish gets bought {on, amount, categoryId, categoryName, own, lineIds} and is priced at what was paid. Own category: closes on the purchase day once saved covers it. Other category: stays open, keep-in-step moves its monthly share to that category's target (clears its own), money assigned there beyond the linked expenses' monthly amount (from the purchase month) counts as put back, shared in plan order; closes the day it's even. A category no expense is linked to counts nothing as put back, and the plan page says to link it in Setup (Shane's Fun money is not linked to Discretionary yet). Plan page: 'Tagged in YNAB, not matched' and 'Bought early'. Found sl-5s3b (teardown stall after a failed action) while testing.
