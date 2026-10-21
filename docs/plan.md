# sth-life plan

The life apps (habits, budget, meals, projects) live in one moon monorepo, share tooling and code, each deploy on
its own, and later integrate through a `life` app. This records what is decided and what is open.

## Decided

- **One repo, `sth-life`**, Bun workspaces underneath and moon on top. Apps are `apps/<app>`; shared code is `packages/<name>`, named `@sth-life/<name>`.
- **Each app is a full vertical slice** that runs on its own: its own UI, server, database file, API and MCP server.
- **Five MCP servers and five APIs eventually**: one per app however it is mounted, plus `life`, which only carries integration-specific tools. Actions always go through each app's RPC client. A federated read API (cross-app joins, or change data capture into a rebuildable read-only database) is deferred until it is clear what it should be.
- **Login**: each app does its own OIDC login with Pocket ID and keeps its own users.
- **Identity across apps**: the shared key is the OIDC identity (issuer and subject). Each app's own primary key stays internal. The little profile data that is shared (display name, time zone) is a small, locked-down schema that lives in every app and is synced between apps as events: every app keeps the full identity event log and serves it, an app that is new or was down catches up from any peer, events carry ids so replays from several peers count once, and the last write wins. Apps share no other domain data; when one needs another's data it calls that app's RPC.
- **Projects** is a Linear-light to-do app: tasks with or without a project, tags, subtasks, renamable Kanban columns, filtering by project; a project is an epic with its own Kanban. How tasks reach the daily dashboard is the interesting part and is planned later.
- **Meals** is MealOps ported onto LiveStore, keeping its React UI and its event storm.
- **Effect Workflow and Cluster** stay out until a cross-app flow needs durable, long-running steps.
- **CI**: one pipeline per app, from one shared Dagger module.
- **Habits lives here.** Since 2026-10-21 prod habits is the LiveStore version, built and deployed from this repo (`.gitea/workflows/habits.yml`: check, publish the image, pin the homelab `habits` stack). The old `habits` repo is archived; its pre-LiveStore main is history only.
- **Order now**: repo shell, habits moved in, budget moved in, shells for meals and projects. `life` and the integration are planned together before any of it is built.

## Open

- How the apps talk: the per-app RPC client packages, the shared `Agenda` idea for a combined Today, where cross-app commitments ("this weekend: the desk project") live.
- Deploying the whole stack as one container and as one container per app from the same repo, both first class.
- One UI technology eventually (habits is FoldKit; budget and meals are React and Mantine).
- Per-app session cookie names (the framework still uses `habits_session`), so apps mounted on one host do not share a cookie.
- Trimming each app's `AGENTS.md` down to what is specific to it, now that the shared rules are here.
