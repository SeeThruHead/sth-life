---
id: sl-5ivh
status: open
deps: []
links: []
created: 2026-10-25T16:39:47Z
type: task
priority: 2
assignee: Shane Keulen
---
# e2e runs against the locally started app, on this Mac and in CI (Dagger), with a seeded test user signing in through the local login, never against production

Shane, 2026-10-25 via lead. Today no app's check runs its e2e, so CI never does. Check each app's e2e harness (playwright.config.ts, tools/e2e-stack.ts): it must start the app locally with a fresh database, seed a test user, and sign in through the local password login, with no production URL or account anywhere. Add the e2e to the Dagger check (Chromium in the container). life-qa reports gaps.


## Notes

**2026-10-25T16:57:33Z**

From life-qa 2026-10-25: (1) e2e never runs in CI: check is typecheck+lint+format+test, test leaves out test:e2e, and Dagger runs only <app>:check, though it already installs chromium and webkit. Plan: each app's check depends on its e2e task. (2) No seeded login for manual QA: bun run dev starts on an empty DATA_DIR. Plan: a dev boot that seeds a known local user (and sample data for budget). (3) apps/suite has no e2e, so nothing checks the apps running together in one Runner. (4) Under rigs/home/bin/heavy (taskpolicy -b), Playwright on the host times out at 45 s per test; in Dagger the browsers run inside OrbStack's VM, outside that policy (to confirm on the first run).

**2026-10-25T17:00:09Z**

Step 1 (this commit): the Dagger check runs <app>:e2e after <app>:check when the project has an e2e task, and the suite's e2e runs each bundled app's e2e. e2e stays out of check, so the host fast loop and bin/heavy runs don't start Playwright. Still to do: a dev boot with a seeded local user (and sample budget data), and a suite e2e that checks the apps running together in one Runner.

**2026-10-25T17:14:35Z**

First container run (3d6b658): habits e2e 41/44. Two failures were trace waits over 15 s under load (SaveHabit, SaveGroup; qa saw the same at load 44); one iPhone scroll test failed at 13.6 s and passes alone in 5.8 s. Trace and sync waits raised to 30 s, the per-test limit to 90 s.
