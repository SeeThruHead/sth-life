---
id: sl-kyb2
status: closed
deps: []
links: []
created: 2026-10-26T01:29:27Z
type: task
priority: 1
assignee: Shane Keulen
---
# Fixtures from the real systems: captured YNAB responses and a Wealthsimple statement, a fixture mode for Wish Farm's dev server

Shane's directive: build and check locally against real data, never push to find out. YNAB: packages/ynab/fixtures from read-only GETs (anonymized memos, notes, payee names), YnabFixtures HttpClient behind YNAB_FIXTURES, a test that every read decodes through YnabClient, wish-farm dev:fixtures. Bank Feed: an anonymized real Wealthsimple statement and a test that it reads fully with balances chaining. AGENTS.md lists every outside system, its fixtures, and how to refresh them (Pocket ID and Web Push noted as not captured).

