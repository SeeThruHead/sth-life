---
id: sl-5iet
status: closed
deps: []
links: []
created: 2026-10-26T03:32:30Z
type: bug
priority: 0
assignee: Shane Keulen
---
# Fixtures hold no real money or names, and stay out of the production image

Shane: the committed YNAB and Wealthsimple fixtures carried his real balances, amounts and account names. Fixed: packages/ynab/tools/anonymize.ts fakes every money value from a fresh random seed and recomputes derived values (account balance, category balance, month totals). Account, group, category, plan and payee names become generic. The Wealthsimple fixture gets fake amounts with a recomputed running balance. YnabFixtures reads the folder named by YNAB_FIXTURES at start-up instead of importing the JSON, and the suite image no longer copies the fixtures. Old files remain in git history; lead is asking Shane about rewriting it. Follow-up: about 33 hand-written tests and sample-data files still carry real category names and real amounts.

