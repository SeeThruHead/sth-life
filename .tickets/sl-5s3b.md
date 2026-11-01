---
id: sl-5s3b
status: open
deps: []
links: []
created: 2026-10-27T19:57:43Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A failed action followed by more actions sometimes stalls the test's shutdown for 30 s (framework)

Seen in apps/wish-farm/src/features/budget/purchases.test.ts while building sl-2foe. When PickPurchase failed with WishNotFound (Effect.flip) and the test then ran a refresh and GetPlan, the test body finished but tearing down its layer timed out (vitest: 'Test timed out in 20000ms', then 'Hook timed out in 10000ms') in roughly one full server run in three. Putting the failing action last in the test makes it pass every time (5 of 5), and plan/handlers.test.ts also fails actions only at the end. Not the keep-in-step outbox job: turning keep-in-step off didn't change it. Repro: ~/tmp/investigations/failed-action-teardown/purchases.test.ts.repro (copy over the test, run bun run test:server in apps/wish-farm a few times). Suspects: Live.afterSuccess or Handler.transaction leaving something open after a failed body, or a LiveStore store left waiting. Worth finding before it shows up as a slow or stuck shutdown in production.


## Notes

**2026-11-01T07:02:27Z**

2026-11-01: reproduced deterministically in budget's 'editing transfers' test once a card payment transfer carries its payment category: a refused edit, then more actions, then the test's teardown waits forever. Logging showed the server store's first push (10 events) ran while the failing action's SQL transaction was open, then a later push of 4, then no more pushes and no refusals. Tried: creating server stores in the Stores layer's own context (pushes then complete, teardown still hangs); stripping sql.transactionService in EventLogRepo (deadlocks: a store's first blocking pull waits for the action creating it). Both reverted. Workaround kept: failing actions last in the test.
