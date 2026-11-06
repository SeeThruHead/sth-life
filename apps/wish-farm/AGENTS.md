# wish-farm

The wish planner: paycheques, bills and wishes on a day-by-day timeline. Today it is the example life app, the shell every new app starts from (sl-2jbn), with identity, settings and an empty Plan page. The planner itself is ticketed under the epic `sl-xntr` in the root `.tickets/`.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Run things only through package.json scripts or the moon tasks that wrap them (`bun run moon run wish-farm:<task>`). Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules), `test:logic` (page and app updates, lint tests), `test:server` (services, repositories, handlers, routes, traces), `test:components` (Storybook stories in Chromium, with `play` interactions and accessibility checks), `test:e2e`. All of them are measured against 100% coverage; a shortfall warns instead of failing. The moon `pure` file group must match `packages/lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, the action added to its feature's group and toolkit (`contract.ts`) and to its handler layers (`handlers.ts`), a handler test, and its trace in `test/traces.test.ts`. `app/Actions.test.ts` fails if an action is missing from RPC, or from MCP without being listed as browser-only.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.

## How work is done

- One ticket at a time. Start it with `tk start`, add notes with `tk add-note` as you learn things, and update or split tickets when the plan changes. Put the ticket id first in every commit subject.
- Test first. Write the failing unit, property, story or e2e test, then the code.
- Traces are part of the behaviour. Every flow has a test in `test/traces.test.ts` that records its spans with `@sth-life/framework/Traces.ts` and asserts the span tree; a renamed or missing span fails it. Before calling a flow done, also read its real trace from the e2e run, from the browser root span down to `sqlite`.
- Tests must catch what they claim to. `bun run moon run wish-farm:mutation` runs Stryker (never in CI, never part of `check`): it changes the code one small step at a time and fails when a change survives the tests. The script runs at the lowest CPU priority with two workers so the machine stays usable. Changes that only the type checker can notice (brand names, service keys, a struct's or a message's field list) are skipped by the `type-only` ignorer in `packages/lint/typeOnly.ts`. Stryker runs the suites through `bun --bun vitest` with its command runner, because its vitest runner can't load under Bun, and `tsconfigFile` points at a file that doesn't exist because Stryker can't read a TypeScript 7 tsconfig and ours needs no rewriting.
- Stories render through FoldKit, which draws on the next frame: a `play` function waits for what it checks (`findBy…`, `waitFor`), or the story passes having rendered nothing.

## Lint specific to wish-farm

The shared rules and the reviewers' checklist are in the root `AGENTS.md`.

`lint/fanIn.test.ts` counts the consumers (features, client pages, client areas) of each concept module against `lint/fan-in.json`. A module may not gain consumers; when one loses some, lower its number in the file. A new module may have at most two (one feature and its client counterpart).

Colour contrast is not checked by the accessibility rules in Storybook (`.storybook/preview.ts`): the palettes are chosen to look right, not to meet a contrast ratio. Every other accessibility rule fails a story.

## YNAB: fun money and purchases tagged #wf

- An expense can be linked to the YNAB category its money is assigned to (`categoryId`, Setup's "Spent from in YNAB"). Keeping YNAB in step sets that category's target to what the linked expenses come to this month, and a refresh leaves that category out of "Other budget targets".
- A YNAB purchase whose memo has `#wf <words>` (or `#wishfarm`) is matched on every refresh (`domains/plan/Purchase.ts`): the open fixed-cost wish whose name holds every word, by the start of a word. No words, no wish or several wishes leave it in `unmatched` until a `PickPurchase`. Lines for one wish add up and refunds come off, so everything is recomputed from what YNAB holds each time.
- A matched wish carries `bought` and is priced at what was paid. Bought from its own Wish Farm category, it closes on the purchase day once saved covers it. Bought from another category, it stays open: its share of each payday goes to that category's target instead of its own, money assigned there beyond the linked expenses counts as put back (shared in plan order), and it closes the day it's even. Nothing counts as put back into a category no expense is linked to.
