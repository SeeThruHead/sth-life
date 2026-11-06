# budget

A self-hosted budgeting app in the style of You Need a Budget: give every dollar a job, move money when plans change, and see what is left in each category. It is being built from scratch on the same framework as Wish Farm (identity, settings, agents over MCP, backups, LiveStore sync), with a FoldKit UI that looks like Wish Farm and habits but stays dense the way a budget screen needs to be.

`apps/budget-legacy` is the earlier React and Mantine version. It is the reference for what budget does and roughly how it looks: every screen and component built here does what its legacy counterpart does, and looks very close to it, in the house style. Nothing is moved over from it; read it, then write the FoldKit version. Its `docs/architecture.md` describes the budget model (accounts, category groups, categories, targets, transactions, assigning money each month). The plan and the YNAB-parity, reports, dashboard and FIRE work are ticketed under `bud-i4ls` in `.tickets/`.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Money is an integer number of milliunits (1000 = one unit of currency) everywhere: events, tables, domain modules. Never a float, never a string. Only the UI formats it.
- Run things only through package.json scripts or the moon tasks that wrap them (`bun run moon run budget:<task>`). Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules), `test:logic` (page and app updates, lint tests), `test:server` (services, repositories, handlers, routes, traces), `test:components` (Storybook stories in Chromium, with `play` interactions and accessibility checks), `test:e2e`. All of them are measured against 100% coverage; a shortfall warns instead of failing. The moon `pure` file group must match `packages/lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
- `bun run storybook` serves the stories on port 6008 (legacy is on 6007, so both can be open side by side).
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, the action added to its feature's group and toolkit (`contract.ts`) and to its handler layers (`handlers.ts`), a handler test, and its trace in `test/traces.test.ts`. `app/Actions.test.ts` fails if an action is missing from RPC, or from MCP without being listed as browser-only.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.

## How work is done

- One ticket at a time. Start it with `tk start`, add notes with `tk add-note` as you learn things, and update or split tickets when the plan changes. Put the ticket id first in every commit subject.
- Test first. Write the failing unit, property, story or e2e test, then the code. Budget math gets property tests (fast-check): money is never created or lost.
- Storybook first, always. Every new screen, panel or change to one is built as a story before it is wired into the app, with sample data that looks like a real budget in use: many accounts, several groups of categories, a year of months, overspent and funded categories, splits, transfers, long names and big amounts (`src/client/sample/`). Take the sheets of those stories (`bun run sheets -- --only <words>`), read them at desktop and phone width, fix what looks wrong, and only then connect the story's component to the page. Screens shown to Shane come from those story sheets, never from an e2e run, whose few made-up rows don't show what the screen looks like full. E2e screenshots prove the wiring, not the design.
- Distinct things get distinct colours. A heading row, a band, a card, a chip, a selected state or a panel never shares its colour with what it sits on; read every sheet for this before calling a screen done.
- Traces are part of the behaviour. Every flow has a test in `test/traces.test.ts` that records its spans with `@sth-life/framework/Traces.ts` and asserts the span tree; a renamed or missing span fails it. Before calling a flow done, also read its real trace from the e2e run, from the browser root span down to `sqlite`.
- Stories render through FoldKit, which draws on the next frame: a `play` function waits for what it checks (`findBy…`, `waitFor`), or the story passes having rendered nothing.

## Lint specific to budget

The shared rules and the reviewers' checklist are in the root `AGENTS.md`.

`lint/fanIn.test.ts` counts the consumers (features, client pages, client areas) of each concept module against `lint/fan-in.json`. A module may not gain consumers; when one loses some, lower its number in the file. A new module may have at most two (one feature and its client counterpart).

Colour contrast is not checked by the accessibility rules in Storybook (`.storybook/preview.ts`): the palettes are chosen to look right, not to meet a contrast ratio. Every other accessibility rule fails a story.

## Reviewers also check, for budget

- Money is milliunits everywhere outside formatting.
- Components take data and messages as props and know nothing about LiveStore or the server; pages connect them.
