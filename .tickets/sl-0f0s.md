---
id: sl-0f0s
status: open
deps: [sl-d4m2]
links: []
created: 2026-10-24T14:05:10Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-g7kz
---
# Typo questions: same account and merchant, a day or two apart, amount off by a changed, swapped, misplaced or dropped digit, or by a small change (up to a couple of dollars); ask 'did you mean 45.76?' with Fix / No, flag anything else; a kind of fix can become automatic once confirmed often


## Notes

**2026-10-24T14:29:43Z**

2026-10-24: pure detection done (Questions.ts): one digit, swapped digits, decimal point, dropped or extra digit (dates within 2 days, any merchant since bank names like Amzn Mktp Ca differ from payees), small change up to $2 (same merchant required); a typo pattern beats a small change, then the closest amount. Real Oct 14-24: 7 questions, 4 bank-only, 2 ledger-only, as by hand. Still to do: asking Shane (UI, Fix/No), applying the fix in the ledger, auto-apply a kind once confirmed often.

**2026-10-25T16:11:13Z**

2026-10-25: nobody is working on this. The pure part is built in apps/bank-feed/src/domains (see the notes above). The rest needs the YNAB ledger adapter (sl-zvnm) and a source (sl-o7mc), so it's back to open.
