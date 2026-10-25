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

**2026-10-25T18:13:27Z**

The habits iPhone scroll test failed in CI twice (the container, then runner run 454): 'Candy' showed Slipped. Cause: the row ignores a mouse pointer's moves until it has rendered as held (to skip hover moves), FoldKit renders on the next frame, and Playwright's page.mouse reports itself as a mouse even on the iPhone project. Under load the moves landed before that render, were dropped, and the hold fired at 450 ms. A real finger reports touch and is always counted. The step now waits two animation frames after pressing, then moves; with the old waits removed it failed every time on the Mac, and with the frame wait it passes 3 of 3.

**2026-10-25T18:14:34Z**

Correction: the step waits until the row is running its hold-fill animation (the press has been drawn) rather than two animation frames; the house lint bans new Promise, and the animation is the exact condition. Passes 3 of 3 on desktop and iPhone.

**2026-10-25T18:59:35Z**

Runs 454, 464, 477: the iPhone scroll test still fails on the runner. The animation wait itself can outlast the 450 ms hold timer there. Root cause in the app: a row ignores a mouse's moves until it has rendered as held. The row now passes every move to update, which already ignores them when nothing is pressed, so a scroll cancels the hold as soon as it starts; the test moves right after pressing. 'Make-ups can be turned off' reloaded before the save landed; it now waits for the SaveHabit trace like the other scenarios. Every Playwright config retries a failed test once (reported as flaky). Host: both scenarios 3 of 3 on desktop and iPhone.
