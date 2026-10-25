# budget-legacy

The earlier budget app, kept as the reference for the new one in `apps/budget`, which is being built from scratch in FoldKit on the shared framework (decided 2026-10-25). Nothing new is built here: read it for what budget does and how it looks. Its tickets moved to `apps/budget/.tickets`.

A self-hosted, local-first budgeting app in the style of You Need a Budget: give every dollar a job, move money when plans change, and see what is left in each category. Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- LiveStore 0.5 holds the budget data on every device and syncs it. One store per budget. Check LiveStore's API against `node_modules/@livestore/*/dist/**/*.d.ts`, never from memory.
- LiveStore is the front-end state: views read from LiveStore queries and commit events through the app's actions. There is no Redux, no React Query, no hand-written cache.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `test:e2e`, `check`, `storybook`) or the moon tasks that wrap them. Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules, `client/lib`), `test:logic` (app updates, lint rules, tools), `test:server`, `test:components` (React components in jsdom), `test:e2e`. The moon `pure` file group must match `packages/lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
- Money is an integer number of milliunits (1000 = one unit of currency) everywhere: events, tables, domain modules. Never a float, never a string. Only the UI formats it.
- Events are forever. Once an event has shipped, its name and the meaning of its fields never change; add a new event or an optional field instead. Every event name is versioned (`v1.TransactionRecorded`).
- A new user action is: an event (if it changes data) with its materializer, a contract entry in `features/<f>/contract.ts`, a step in `features/<f>/steps.ts` that runs on the phone and the server alike, a handler in `features/<f>/handlers.ts`, registration in `app/Api.ts`, `app/Tools.ts` and `app/Handlers.ts`, and a test.
- Work is tracked with `tk` in `.tickets/` under the epic for the current milestone.

## Domains

Start with few, and split only when a boundary is real.

- **configuration**: budgets, accounts, category groups, categories, targets, payees, scheduled transactions. What you set up.
- **transactions**: what happened. Transactions (with splits and transfers), cleared and reconciled state, and money assigned to categories each month.
- The budget math (ready to assign, available with rollover, overspending, target progress, auto-assign) is pure functions over both, in whichever domain owns the concept. A rule written in a component or a service instead of a pure module is a defect.

## How work is done

- One ticket at a time. Start it with `tk start`, add notes with `tk add-note` as you learn things, and update or split tickets when the plan changes.
- Commit at least once per ticket, and more often when a ticket has separable steps. Put the ticket id first in the subject (`bud-x3xb: transactions record splits ...`). Never batch several tickets into one commit.
- Test first. Write the failing unit, property or e2e test, then the code. Budget math gets property tests (fast-check): money is never created or lost.
- Read the spans. When wiring a flow, run it and read its trace from the browser root span down to `LiveStore.commit`, and the server's `Sync.Push` down to `sqlite`, before calling it done. A missing or misnamed span is a bug.

## Lint specific to budget

The shared rules and the reviewers' checklist are in the root `AGENTS.md`.

The components copied from the earlier budget app (`src/client/components`, `theme`, `types`, `lib`) are exempt from the style rules and from the strictest compiler options (`tsconfig.ui.json`).

## Reviewers also check, for budget

- Money is milliunits everywhere outside formatting.
- Components take data and callbacks as props and know nothing about LiveStore; pages connect them.
- Events, like contracts, only grow.
