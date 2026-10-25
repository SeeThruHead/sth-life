---
id: sl-d4m2
status: open
deps: [sl-zvnm, sl-o7mc]
links: []
created: 2026-10-24T14:05:10Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-g7kz
---
# Matching: same account, same amount, date within a few days, payee learned from earlier answers (bank TIM HORTONS #1234 = your Tim Hortons); a match clears the ledger entry


## Notes

**2026-10-24T14:22:12Z**

2026-10-24 trial on Oct 14-24 Bank Cash paste: one ledger entry can equal several bank charges (Amazon 150.00 = 42.50 + 79.99 + 27.51), so matching needs a combination rule; small recurring charges (Opencode, ChatGPT, PayPal) are the usual forgotten entries. Parser prototype: ~/tmp/investigations/bank-feed/paste.py (plain-text paste: Today/Yesterday/'October 22, 2026' headers, amount line, balance line, Pending marker, entries without a type line).

**2026-10-24T14:23:36Z**

Also recognise ATM withdrawals as cash plus a fee (ledger 60.00, bank 63.00/62.50) and fee reimbursements (ATM fee reimbursement, CASHBACK) as their own kind.

**2026-10-24T14:28:04Z**

2026-10-24: pure matcher done (exact within 4 days preferring closest day then same merchant; one entry covering 2-3 charges; cash withdrawal entered without its ATM fee up to $10). On real Oct 14-24 data: 22 matched, 1 split, 11 bank-only, 9 ledger-only, same as the hand check. Still to do: payees learned from answers, fee reimbursements as their own kind, clearing in the ledger (needs sl-zvnm).

**2026-10-25T16:11:13Z**

2026-10-25: nobody is working on this. The pure part is built in apps/bank-feed/src/domains (see the notes above). The rest needs the YNAB ledger adapter (sl-zvnm) and a source (sl-o7mc), so it's back to open.
