# sth-life plan

The life apps (habits, wish-farm, bank-feed, budget, meals, projects) live in one Moon monorepo and share suite-specific tooling and infrastructure. Each app is useful on its own; they run together and talk through the platform. This records what is decided and what is open.

Read [Suite architecture](architecture.md) for how the apps run and talk to each other, and [Engineering philosophy](engineering-philosophy.md) for the framework, generators and enforcement direction. Both describe the target; not all of it is built.

## Decided

- **One repo, `sth-life`**, Bun workspaces underneath and Moon on top. Apps are `apps/<app>`; shared code is `packages/<name>`, named `@sth-life/<name>`.
- **Each app is a full vertical slice**: its own UI, domains, database, API and MCP surface. Apps do not read each other's tables or import each other's code.
- **One image, one container, one process for the suite**, run by the platform's runner: environment configuration says which apps are on, each app has its own subdomain and its own port, and its own folder under `/data`. Running one app is as easy as running five. See `architecture.md`.
- **The platform provides input and output** (SQL on the app's own database, files in its own folder, outbound HTTP, configuration, tracing) and keeps one app's failure away from the others.
- **Apps talk through events.** Published events go from each app's outbox to a bus log the platform owns; subscribers keep their own position. RPC is for decisions that depend on another app's consistency boundary, and endpoints speak the owner's concepts. See `architecture.md`.
- **Separate public surfaces**: one RPC API and MCP surface per app. Each app's public contract package holds its RPC contract and its published event schemas.
- **Specialized framework**: sth-life owns its framework and generators. It shares engineering principles and tool choices with sth-retro, not a framework package. LiveStore and PWA support are core shared architecture for the life apps.
- **Login**: each app does its own OIDC login with Pocket ID and keeps its own users.
- **Identity is per app** (2026-10-24): a person has a separate account in each app, and nothing in sth-life holds a shared user record, so the apps stay deployable on their own. Pocket ID is the single sign-on; without it, a person creates the same username and password in each app. Where apps need to name the same person (events on the bus), they use the OIDC identity (issuer and subject). Each app's own primary key stays internal.
- **Admin is per app** (2026-10-24): each app's deploy configuration names its admin by login (the Pocket ID subject, or a username for password sign-in), not by the app's internal key, which a fresh install changes. The suite can also name one Pocket ID admin for every app it runs, which each app's own setting overrides; split into containers, each container gets the same setting. Only the admin sees Back up now and Restore in that app's Settings. Shared display name and time zone use a small, locked-down schema, published as events on the bus; the last write wins.
- **Projects** is a Linear-light to-do app: tasks with or without a project, tags, subtasks, renamable Kanban columns, filtering by project; a project is an epic with its own Kanban. How tasks reach the daily dashboard remains to be planned.
- **Meals** is MealOps ported onto LiveStore, keeping its React UI and its event storm.
- **Effect Workflow and Cluster** stay out until a cross-app flow needs durable, long-running steps.
- **CI**: shared Dagger validation with independently cached per-app checks, using the same package scripts and Moon tasks as local development. Apply the Effect compiler and linter patches explicitly when installation skips lifecycle scripts.
- **Bank Feed** is its own app: it pulls transactions from the bank through pluggable sources (first, files Shane downloads from Wealthsimple himself, dropped in a folder or uploaded) and checks them every day against the ledger you enter by hand (YNAB now, budget later). Matches it finds are marked cleared (never un-cleared, never touching reconciled ones). It looks for typos rather than amount thresholds: same account, same merchant, a day or two apart, and an amount that differs by a changed, swapped, misplaced or dropped digit, or by a small change of up to a couple of dollars; it asks you "did you mean $39.50?" and anything else is flagged. The ledger's last reconciliation is its starting point: everything before it is closed and left alone. From then on Bank Feed is the only thing that reconciles, and only when the bank balance equals the cleared balance after matching and fixes; it never writes a balance adjustment by itself, so a difference it can't explain becomes a question. It runs on its own, reports through a daily notification and a review list, and answers over MCP. It has its own YNAB token.
- **No bank password ever leaves Shane, and no bank's website is automated.** Sharing credentials breaks the bank's terms and its fraud protection (Wealthsimple's terms, section 3), and its terms also forbid scraping (section 7.3). A source may only use data the bank hands Shane through a sanctioned channel: his own downloads, a bank's official API, or an aggregator connection the bank authorizes through OAuth.
- **The ledger knows nothing about banks.** Neither YNAB's file or direct import and matching nor any CSV import in budget is used: budget offers only a plain integration API (create a transaction with an external id so retries never duplicate it, change it, mark it cleared or reconciled, list changes since a point), and Bank Feed is the tool that uses it.
- **Wish Farm refreshes from YNAB every day** by itself and takes cash from YNAB's balances, so the plan never drifts from what happened.
- **Habits and wish-farm are in production**, each still built and deployed by its own workflow (`.gitea/workflows/<app>.yml`) into its own homelab stack until the suite deploy replaces them.

## Open

- What `life` is now that apps talk over the bus: the combined Today (the shared Agenda idea) and integration-only MCP tools, and where cross-app commitments such as a weekend project live.
- When an app keeps failing, whether the runner restarts it forever or gives up after a number of tries.
- The name of each app's public contract package (`packages/<app>-rpc` was the plan when it held only RPC).
- Concrete generator APIs and protected framework and feature authoring boundaries, established through representative features.
- One UI technology eventually (habits and wish-farm are FoldKit; budget and meals are React and Mantine).
- Trimming each app's AGENTS.md to what is specific to it.
