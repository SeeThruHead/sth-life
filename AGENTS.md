# sth-life

Shane's life apps in one monorepo: small, self-hosted, local-first apps that each work on their own and will later
integrate. Each app keeps its own `apps/<app>/AGENTS.md` for what is specific to it; this file holds the rules they
all share. Read `docs/plan.md` for where the monorepo is going and what has been decided, and `docs/architecture.md`
for how the apps run together and talk to each other.

| Path | What |
| --- | --- |
| `apps/habits` | habit tracker (LiveStore version), FoldKit UI |
| `apps/wish-farm` | wish planner: paycheques, bills and wishes on a timeline, linked to YNAB, FoldKit UI |
| `apps/budget` | YNAB-style budget, React and Mantine UI, design stage |
| `apps/meals` | MealOps, to be ported onto this stack (design only for now) |
| `apps/projects` | Linear-light to-do app (not started) |
| `apps/bank-feed` | bank transactions from pluggable sources, reconciled daily against the hand-entered ledger; pure core only so far |
| `apps/suite` | runs the enabled apps together in one process, each on its own port (`Runner.fromEnvironment`) |
| `packages/kernel` | ids every app needs, `Actor`, `newId`, days, `Today` |
| `packages/framework` | actions, handlers, auth, database, outbox, observability, LiveStore sync and server stores, forms, the app side of the event bus (publisher, subscriptions, relay) |
| `packages/platform` | the app runner: an app definition (`App.make`), the runner, the services the platform gives each app, and the bus log (`docs/architecture.md`) |
| `packages/lint` | the house lint rules (oxlint plugin), their fixtures, the base oxlint config |
| `packages/ynab` | YNAB API client (Effect HttpClient, schemas for the endpoints in use) |

## Tooling

- Bun installs and runs everything (workspaces with isolated installs, so a package only sees the dependencies it declares). moon runs tasks and caches them. Never invoke a tool binary directly: use the package's scripts (`bun run check` inside a project) or moon (`bun run moon run habits:check`, `bun run check:affected` at the root).
- moon's JavaScript toolchain (`.moon/toolchains.yml`) reads each `package.json`: project dependencies come from its `workspace:*` entries, and every task's hash includes the locked version of each dependency the project declares. An app's `check` runs the checks of the packages it depends on first.
- A task's hash does not include the hashes of the tasks it depends on, so a workspace package's sources are not part of its dependants' hashes on their own. Each project's `moon.yml` has an `upstream` file group (the root `package.json` and the `package.json` and sources of each workspace package it consumes, the shared lint config included) in every task's inputs, so a change upstream reruns its dependants instead of returning a cached pass. A project that starts consuming another package adds it there.
- Versions are pinned exactly and kept the same across projects (Effect 4.0.5, LiveStore 0.5.0, TypeScript 7.0.2, vitest 5.0.5, oxlint 1.88.0, oxlint-tsgolint 7.0.2004, @effect/tsgo 0.53.4). Change a version everywhere at once. `@effect/tsgo` patches only the TypeScript, oxlint and oxlint-tsgolint versions its README lists as supported, so bump those together.
- One Dagger module (`dagger/`) checks any app; production runs every app in one container, the suite (`apps/suite`, one image built by `apps/suite/Dockerfile`, homelab stack `life`, each app on its own port behind its own subdomain, its data in `/data/<app>`, its settings in environment variables prefixed with its name, such as `HABITS_OIDC_CLIENT_ID`). One Gitea workflow (`.gitea/workflows/suite.yml`) checks every app in it and deploys the image; an app not yet in the suite keeps its own workflow (`.gitea/workflows/<app>.yml`). A workflow that publishes first asks the registry whether `<image>:<commit sha>` already exists (`scripts/ci/image-exists`); if it does, the check and build are skipped and the run goes straight to deploy. So when actively working on this machine, the default is `scripts/ci/local suite` (or `<app>` for an app outside the suite) after each commit you mean to ship: it runs the same Dagger check and the same publish here, tagged with HEAD, and the push that follows only deploys. The agent decides per push; a plain push still runs everything on the runner, so skipping it is never wrong, only slower and harder on the runner's disk.
- moon's task cache is shared through `moon-cache.sthloc.vip` (`remote` in `.moon/workspace.yml`; the homelab `moon-cache` stack). A task that already ran for the same inputs anywhere is restored instead of rerun. It needs `MOON_CACHE_TOKEN`: on the Mac mini `scripts/ci/local` reads `~/.config/moon/cache-token`, CI has it as a secret, Dagger gets it as `--moon-cache-token`. Without the token moon just runs without the cache. What keeps a shared cache honest here: a task's hash covers its inputs (every source of the app and of the packages in its `upstream` group, the lint and moon configs), its dependency versions and the Bun version, which is why `.moon/toolchains.yml` pins `bun: 1.4.2`, the same version as the Dagger image. The hash does not cover the operating system, and that is accepted on purpose: running checks on the Mac host is the fast path (`wish-farm:check` with every task running: 42 s on the host, 108 to 146 s in the Dagger container, 4 to 5 min on the runner), so iterate with `bun run moon run <app>:check` on the host; those results are uploaded and count as hits for the Dagger check in `scripts/ci/local` and for the Linux runner (moon installs the pinned bun on the host, so the two hash identically). The nightly workflow (`.gitea/workflows/nightly.yml`, 3 AM) runs every app's check in the Linux container with `--moon-cache write`: nothing is taken from the cache, everything runs, and the results refresh it, which is what catches a platform difference a hit would hide. To audit a hit, `bun run moon hash <hash>` prints everything that went into it; to prove the inputs are complete, change an upstream file and confirm the dependant reruns.
- Lefthook at the root: typecheck and lint of affected projects before a commit, tests of affected projects before a push, and the no-AI-attribution check on commit messages.
- `bun run setup` at the root (run by `prepare` on install) patches TypeScript and oxlint with `@effect/tsgo` (`bun run patch`) and installs the Lefthook hooks. Dagger installs with `--ignore-scripts` and runs `bun run patch` itself. An unpatched oxlint has no `effecttsgo` rules, so `packages/lint/fixtures/floating-effect.ts` fails the lint tests with a `NoReport` error that says to run `bun run patch`. `bun run unpatch` restores the original binaries.

## Shared rules

- Effect v4. Read `~/code/reference/effect/LLMS.md` and check APIs against `~/code/reference/effect/packages` before writing Effect, never from memory. LiveStore APIs are checked against `node_modules/@livestore/*/dist/**/*.d.ts`.
- Each app is a vertical slice: its own domains, events, routes, UI, database and MCP surface. Apps never import each other's code. They tell each other what happened with published events on the platform's bus, and use another app's RPC only when a decision depends on that app's consistency boundary (`docs/architecture.md`). Shared code lives in `packages/` and knows nothing about any app.
- Data that changes is events (LiveStore), versioned (`v1.Name`), and an event never changes meaning once shipped.
- A new migration is numbered later than every migration the app already has, the framework's and the platform's included: Effect's migrator skips any id at or below the latest one applied. Each app's `lint/migrations.json` lists its migrations in the order they were added, and `lint/migrations.test.ts` fails when one is missing, shares a number, or is numbered earlier.
- Every key is a branded UUIDv7; every value with domain meaning is branded. The cross-app identity of a person is their OIDC identity (issuer and subject), not an app's internal key.
- The house lint rules (`packages/lint`) apply to every project: no loops, no `let`, no mutation, no casts, no comments, no nested ifs, deterministic time and randomness, boundaries between domains, client and server. `packages/<p>/src/x.ts` is treated as `<p>/x.ts`, so framework code may use SQL and clients may not import it.
- Test first, 100% coverage per suite, and read the trace of a flow before calling it done.
- Work is tracked with `tk`: monorepo work in `.tickets/` at the root, app work in the app's own `.tickets/`. Put the ticket id first in every commit subject, one ticket per commit.

## Forms

Every form is built the same way, with `packages/framework/src/Form.ts`. Never write a validation message in client code, and never keep a form error as a loose string.

- The rule for a field is the domain schema that decodes what the person typed into the domain value: `CategoryNameInput = Schema.Trim.pipe(Schema.decodeTo(CategoryName))`. It lives in the domain's concept module, next to the type it produces, so the server and the form check the same thing.
- Every check on that schema carries a `message` written for the person filling in the form: `Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })`. A field shows the message of the first check it fails, so list the checks in the order a person should fix them (empty before format). A check without a message shows "Check this value", never Effect's developer text.
- Normalising what was typed (trim, lowercase) belongs in that input schema (`UsernameInput` trims and lowercases), never in the page.
- The page builds one form from its rules: `const categoryForm = Form.make({ name: CategoryNameInput })`. Each field in the draft is a `Form.Text` (`NotValidated`, `Valid` or `Invalid` with its messages, the same shape as FoldKit's field state), and the draft schema says so: `Schema.Struct({ name: Form.Text, hue: Hue })`. A choice that can be missing is a field too, with the chosen id as its text (`CategoryChoice`). Values a control can't get wrong (a swatch, a toggle, a stepper) stay plain. Editing starts from `Form.filled(value)` per field.
- Messages per field: a change (`form.edit(draft, "name", value)`) and leaving the field (`form.leave(draft, "name")`). A field is judged once it has been left or submitted, and from then on on every change. Submit is `form.submit(draft)`: it checks every field and returns the checked draft and, when all pass, the decoded values. Send the values, never the raw text. A form whose fields change with a mode (log in or sign up) makes one form per mode.
- What only the server can judge (wrong password, username taken) comes back as the server's answer and is shown as one page-level message; it is never a field rule.
- The view renders each text field with the app's `TextField` (label, input, messages) or `TextControl` (input and messages, optionally sharing a row with an `action` button), which take the `Form.Text`, so a field cannot be drawn without its errors. Other controls show their field's messages with `Form.errors(field)`. `house/boundaries` stops client code importing FoldKit's `fieldValidation` rules.
- A page that starts using a domain module's input schemas becomes one more consumer of it in the app's fan-in baseline (`lint/fan-in.json`); raise it in the same commit and say why.

## What the linter enforces

`packages/lint/house-rules.ts` is an oxlint JS plugin; each rule has fixtures in `packages/lint/fixtures/` checked by `packages/lint/house-rules.test.ts`.

| Rule                                                        | What it stops                                                                                                                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `house/boundaries`                                          | a domain importing another domain; `effect/sql` outside `*Repo.ts`, `migrations.ts`, `framework/` and tests; client code importing server code, Bun/SQL packages or FoldKit's `fieldValidation`; handlers importing a transport; a concept module importing `Context` or `Layer` |
| `house/markup-in-components`                                | `h.*` element calls or StyleX definitions anywhere in `src/client` except `components/`, `theme/` and `stories/`                                                                                                                                    |
| `house/run-at-entry-only`                                   | `Effect.run*` or `runMain` anywhere but `src/app/server.ts` and `tools/` scripts                                                                                                                                                                    |
| `house/no-casts`                                            | `as` and `<T>` casts (`as const` is fine)                                                                                                                                                                                                           |
| `house/deterministic`                                       | `Date`, `Date.now`, `Math.random`, `crypto.randomUUID`                                                                                                                                                                                              |
| `house/days-from-clock`                                     | `DateTime.formatIsoDate` outside `kernel/Day.ts`, and SQL date functions (`substr`, `date`, `strftime`, ...) outside migrations shipped before the rule; a Day comes only from `dayOf` with the user's time zone and 2 a.m. cutoff                  |
| `house/shared-logic` (warning)                              | the same logic, even with names changed, written both in client code and in server code or a pure module (40-token windows; `packages/lint/duplicates.ts`); move it into one pure domain module both import                                                  |
| `house/no-gen-wrapper`                                      | a function with parameters that only returns `Effect.gen` (use `Effect.fn`)                                                                                                                                                                         |
| `house/no-loops`, `no-let`, `no-mutation`                   | loops, `let`/`var`, in-place array methods, property assignment, `Object.assign` onto existing values, `++`/`--`                                                                                                                                    |
| `house/no-comments`, `no-nested-if`, `no-multiline-logical` | comments, nested `if`, multi-line and/or chains                                                                                                                                                                                                     |

`packages/lint/layout.ts` is the one place that says which domain files are server-only (the service named after its domain, `*Repo.ts`, `migrations.ts`, identity's `Passwords` and `Secrets`); every other file in a domain is a pure concept module that the client may share. Each app's vitest configs read the same list.

Built-in rules also on: `typescript/no-explicit-any`, `typescript/consistent-type-definitions` (type), `typescript/no-non-null-assertion`, `import/no-cycle`, and the correctness and suspicious categories. Lint is type-aware (`oxlint-tsgolint`), so those categories include the type-aware TypeScript rules, except the ones that clash with house conventions: `consistent-return` (`return yield*` on failure), `unbound-method` (service members are closures), `no-unnecessary-type-conversion` (`String()` strips a brand), and the two type-assertion rules (`house/no-casts` already bans casts).

Effect diagnostics come from oxlint only (`effecttsgo/*` rules); the language service in each `tsconfig.json` has `diagnostics: false`, so `tsc` reports none and nothing is reported twice. `packages/lint/oxlintrc.json` lists every `effecttsgo` rule as `error` or `off`. On: the `@effect/tsgo` strict preset (its default diagnostics) without `unstable-api-usage` and `experimental-api-usage`, plus `any-unknown-in-error-context`, `abort-controller-in-effect`, `extends-native-error`, `instance-of-schema`, `new-promise`, and `global-console`, `global-timers` and `process-env` with their `-in-effect` forms. Off because a house rule covers them: `global-date`, `global-random`, `crypto-random-uuid` (`house/deterministic`) and `unsafe-effect-type-assertion` (`house/no-casts`). The rest of `effect-native`, `style` and `antipattern` are off because they clash with house style or fire across most files (`prefer-effect-array`, `strict-effect-provide` in tests, `prefer-namespace-import`).

## What reviewers check instead

These need judgment, so they are not lint rules.

- Every value with domain meaning is branded; every key is a branded UUIDv7.
- Every resource is acquired in a scope, by the one module that owns that kind of resource.
- Each function reads at one level of abstraction: handlers orchestrate, services execute the domain, pure modules hold the rules, repositories hold SQL.
- A rule written in `client/` or inside a service instead of the pure module that owns the concept is a defect.
- No near-duplicate helpers; a second caller means one shared module.
- Nothing outside the database happens inside a handler's transaction; it goes through the outbox.
- What other apps depend on (published events and public RPC in an app's public contract package), LiveStore events and stored rows only grow: nothing removed, renamed or given a new meaning. Internal RPC and MCP tools change freely with the app (`docs/architecture.md`, Three surfaces).
- Spans: `Effect.fn` names match `Module.method`. Business code does not annotate spans or log; the action span gets its attributes at the boundary.
