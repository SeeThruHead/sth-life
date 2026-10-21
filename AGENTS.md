# budget

A self-hosted, local-first budgeting app in the style of You Need a Budget: give every dollar a job, move money when plans change, and see what is left in each category. Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- LiveStore 0.5 holds the budget data on every device and syncs it. One store per budget. Check LiveStore's API against `node_modules/@livestore/*/dist/**/*.d.ts`, never from memory.
- The UI is React with Mantine. LiveStore is the front-end state: components read from LiveStore queries and commit events through the app's actions. There is no Redux, no React Query, no hand-written cache.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `test:e2e`, `check`, `storybook`) or the moon tasks that wrap them. Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules, `client/lib`), `test:logic` (app updates, lint rules, tools), `test:server`, `test:components` (React components in jsdom), `test:e2e`. The moon `pure` file group must match `lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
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

## What the linter enforces

`lint/house-rules.ts` is an oxlint JS plugin; each rule has fixtures in `lint/fixtures/` checked by `lint/house-rules.test.ts`.

| Rule                                                        | What it stops                                                                                                                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `house/boundaries`                                          | a domain importing another domain; `effect/sql` outside `*Repo.ts`, `migrations.ts`, `framework/` and tests; client code importing server code or Bun/SQL packages; handlers importing a transport; a concept module importing `Context` or `Layer` |
| `house/run-at-entry-only`                                   | `Effect.run*` or `runMain` anywhere but `src/app/server.ts` and `tools/` scripts                                                                                                                                                                    |
| `house/no-casts`                                            | `as` and `<T>` casts (`as const` is fine)                                                                                                                                                                                                           |
| `house/deterministic`                                       | `Date`, `Date.now`, `Math.random`, `crypto.randomUUID`                                                                                                                                                                                              |
| `house/days-from-clock`                                     | `DateTime.formatIsoDate` outside `kernel/Day.ts`, and SQL date functions outside old migrations; a day comes only from the user's time zone                                                                                                         |
| `house/shared-logic` (warning)                              | the same logic written both in client code and in server code or a pure module; move it into one pure domain module both import                                                                                                                     |
| `house/no-gen-wrapper`                                      | a function with parameters that only returns `Effect.gen` (use `Effect.fn`)                                                                                                                                                                         |
| `house/no-loops`, `no-let`, `no-mutation`                   | loops, `let`/`var`, in-place array methods, property assignment, `Object.assign` onto existing values, `++`/`--`                                                                                                                                    |
| `house/no-comments`, `no-nested-if`, `no-multiline-logical` | comments, nested `if`, multi-line and/or chains                                                                                                                                                                                                     |

The components copied from the earlier budget app (`src/client/components`, `theme`, `types`, `lib`) are exempt from the style rules and from the strictest compiler options (`tsconfig.ui.json`) until they are brought in line; that work is ticketed. Anything new is held to the full rules.

Built-in rules also on: `typescript/no-explicit-any`, `typescript/consistent-type-definitions` (type), `typescript/no-non-null-assertion`, `import/no-cycle`, and the correctness and suspicious categories.

## What reviewers check instead

These need judgment, so they are not lint rules.

- Every value with domain meaning is branded; every key is a branded UUIDv7; money is milliunits.
- Every resource is acquired in a scope, by the one module that owns that kind of resource.
- Each function reads at one level of abstraction: handlers and steps orchestrate, services execute the domain, pure modules hold the rules, repositories hold queries.
- Components take data and callbacks as props and know nothing about LiveStore; pages connect them.
- No near-duplicate helpers; a second caller means one shared module.
- Public RPC and MCP contracts, schemas, events and stored rows only grow: nothing removed, renamed or given a new meaning.
- Spans: `Effect.fn` names match `Module.method`. Business code does not annotate spans or log; the action span gets its attributes at the boundary.
