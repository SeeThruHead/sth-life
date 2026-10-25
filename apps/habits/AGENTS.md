# habits

Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `test:e2e`, `check`) or the moon tasks that wrap them. Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules, `client/lib`), `test:logic` (page and app updates, lint rules, tools), `test:server`, `test:components`, `test:e2e`; `moon run habits:<task>` reruns only what the change touched. The moon `pure` file group must match `packages/lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, the action added to its feature's group and toolkit (`contract.ts`) and to its handler layers (`handlers.ts`), and a test. Nothing else. `app/Actions.test.ts` fails if an action is missing from RPC, or from MCP without being listed as browser-only.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.
- Work is tracked with `tk` in `.tickets/` under the epic `hab-my7h`.

## How work is done

- One ticket at a time. Start it with `tk start`, add notes with `tk add-note` as you learn things, and update or split tickets when the plan changes.
- Commit at least once per ticket, and more often when a ticket has separable steps. Put the ticket id first in the subject (`hab-x3xb: e2e harness ...`). Small, focused commits keep the history usable for change-coupling analysis (which files change together, which areas are hot), so never batch several tickets into one commit.
- Test first. Write the failing unit, property or e2e test, then the code. A refactor starts with e2e scenarios that pin down today's behaviour.
- Read the spans. When wiring a flow, run it (e2e or dev server with a collector) and read its trace from the browser root span down to `sqlite` before calling it done. A missing or misnamed span is a bug.

## Lint specific to habits

The shared rules and the reviewers' checklist are in the root `AGENTS.md`.

`lint/fanIn.test.ts` counts the consumers (features, client pages, client areas) of each concept module against `lint/fan-in.json`. A module may not gain consumers; when one loses some, lower its number in the file. A new module may have at most two (one feature and its client counterpart).
