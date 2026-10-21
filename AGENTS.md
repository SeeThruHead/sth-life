# sth-life

Shane's life apps in one monorepo: small, self-hosted, local-first apps that each work on their own and will later
integrate. Each app keeps its own `apps/<app>/AGENTS.md` for what is specific to it; this file holds the rules they
all share. Read `docs/plan.md` for where the monorepo is going and what has been decided.

| Path | What |
| --- | --- |
| `apps/habits` | habit tracker (LiveStore version), FoldKit UI |
| `apps/budget` | YNAB-style budget, React and Mantine UI, design stage |
| `apps/meals` | MealOps, to be ported onto this stack (design only for now) |
| `apps/projects` | Linear-light to-do app (not started) |
| `packages/kernel` | ids every app needs, `Actor`, `newId`, days, `Today` |
| `packages/framework` | actions, handlers, auth, database, outbox, observability, LiveStore sync and server stores |
| `packages/lint` | the house lint rules (oxlint plugin), their fixtures, the base oxlint config |

## Tooling

- Bun installs and runs everything (workspaces with isolated installs, so a package only sees the dependencies it declares). moon runs tasks and caches them. Never invoke a tool binary directly: use the package's scripts (`bun run check` inside a project) or moon (`bun run moon run habits:check`, `bun run check:affected` at the root).
- An app's `check` runs the checks of the packages it depends on first (`dependsOn` in its `moon.yml`).
- Versions are pinned exactly and kept the same across projects (Effect 4.0.5, LiveStore 0.5.0, TypeScript 7.0.2, vitest 5.0.5, oxlint 1.88.0). Change a version everywhere at once.
- One Dagger module (`dagger/`) checks any app; each app has its own Gitea workflow (`.gitea/workflows/<app>.yml`) that runs when the app or the shared code changes.
- Lefthook at the root: typecheck and lint of affected projects before a commit, tests of affected projects before a push, and the no-AI-attribution check on commit messages.

## Shared rules

- Effect v4. Read `~/code/reference/effect/LLMS.md` and check APIs against `~/code/reference/effect/packages` before writing Effect, never from memory. LiveStore APIs are checked against `node_modules/@livestore/*/dist/**/*.d.ts`.
- Each app is a vertical slice: its own domains, events, server, UI, database and MCP server. Apps never import each other's code. When one app needs another, it calls that app's RPC client (`packages/<app>-rpc`, once those exist). Shared code lives in `packages/` and knows nothing about any app.
- Data that changes is events (LiveStore), versioned (`v1.Name`), and an event never changes meaning once shipped.
- Every key is a branded UUIDv7; every value with domain meaning is branded. The cross-app identity of a person is their OIDC identity (issuer and subject), not an app's internal key.
- The house lint rules (`packages/lint`) apply to every project: no loops, no `let`, no mutation, no casts, no comments, no nested ifs, deterministic time and randomness, boundaries between domains, client and server. `packages/<p>/src/x.ts` is treated as `<p>/x.ts`, so framework code may use SQL and clients may not import it.
- Test first, 100% coverage per suite, and read the trace of a flow before calling it done.
- Work is tracked with `tk`: monorepo work in `.tickets/` at the root, app work in the app's own `.tickets/`. Put the ticket id first in every commit subject, one ticket per commit.
