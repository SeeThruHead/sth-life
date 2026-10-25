---
id: sl-o5lb
status: open
deps: [sl-d4m2]
links: []
created: 2026-10-24T14:05:10Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-g7kz
---
# Gaps and balances: bank transactions missing from the ledger (add unapproved and flagged), ledger entries the bank never shows after N days (flag), bank balance vs cleared balance with the difference broken down, reconcile when they agree


## Notes

**2026-10-24T14:20:17Z**

2026-10-24 Shane: the last reconciliation in the ledger is the baseline; everything at or before it is closed and never touched or re-explained. From then on Bank Feed is the only thing that reconciles: it marks transactions reconciled only when the bank balance at a date equals the ledger's cleared balance after matching and fixes, and never writes an adjustment on its own; an unexplained remainder becomes a question. Check whether setting cleared=reconciled through the API updates YNAB's last_reconciled_at. BANK CHEQUING baseline: Oct 14 2026.

**2026-10-24T14:30:16Z**

2026-10-24: pure explanation done (Balance.ts): bank minus ledger = missing (bank-only) - extra (ledger-only) + typos (bank - entry per question) + ATM fees, with anything left as unexplained; reconcilable only when the balances agree and nothing is open. Checked against the real Oct 14-24 numbers (difference -56.87 explained to the cent). Still to do: running it from the baseline reconciliation, and marking reconciled in the ledger (needs sl-zvnm).

**2026-10-25T16:11:13Z**

2026-10-25: nobody is working on this. The pure part is built in apps/bank-feed/src/domains (see the notes above). The rest needs the YNAB ledger adapter (sl-zvnm) and a source (sl-o7mc), so it's back to open.
