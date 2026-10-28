---
id: sl-o1pk
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# Wish Farm uses the Budget contract instead of YNAB, hands its stored tokens to the connector, and the suite, dev server and e2e stack run the connector


## Notes

**2026-10-28T23:00:27Z**

Wish Farm's BudgetSource is per person now (connect, disconnect, snapshot, apply); ConnectorSource implements it over the Budget contract via Internal.client('ynab'); when the suite has no ynab peer or key it's 'YNAB isn't running in this suite'. Its YNAB shaping logic is unchanged. Budget maps a user to a person through ActorResolver.subjectOf + personOf('wish-farm', subject). New connections store no token (planId and sealedToken ''). Hand-over: at start-up a job queues budget.hand-over for every user still holding a sealed token; the deliverer opens it with Wish Farm's vault, Connects it at the connector, then clears it; one it can't open stays and is retried by the outbox. Busy-YNAB retries moved to the connector: SetTarget, MoveCategory and Unschedule retry 3 times on status 0, 429 or 5xx, then refuse. Suite runs the connector on port 3004 (internal only, no Traefik route) and its image copies budget-contract and ynab-connector; dev:fixtures runs Wish Farm and the connector through the suite. Verified on fixtures: connect and refresh go through the connector (2 incomes, 26 expenses); the internal path answers 401 without the key.
