# Architecture

How the budget app is built, in the order you'd need it. If the code and this document disagree, one of them is wrong; fix it in the same change.

## What the app is

A self-hosted budgeting app for one household, in the style of You Need a Budget. One Bun process serves the web app, the RPC API, the sync endpoint, and an MCP endpoint for agents. All state lives in one SQLite file. Login is Pocket ID. Traces go out over OTLP.

The data is local-first. Every device holds a full copy of the budget in its own SQLite database (LiveStore, in the browser's private file storage) and works with no connection: entering a transaction at the till, moving money between categories, editing targets. Changes sync when a connection is back.

## Decisions

1. **Budget data is a log of events.** Every change is an event with a versioned name (`v1.TransactionRecorded`, `v1.MoneyAssigned`). Each device builds its tables from the events. Events never change once shipped.
2. **One store per budget.** A budget's events live in one LiveStore store whose id is the budget id. People who share a budget sync the same store. The server checks that a caller belongs to the budget before it accepts or sends its events.
3. **Accounts, sessions, tokens and push stay in plain SQL tables** on the server, behind RPC, as before. They are not budget data and are not local-first.
4. **Money is integer milliunits.** 1000 milliunits is one unit of currency. No floats anywhere outside formatting.
5. **Nothing derived is stored as truth.** Balances, available amounts, ready to assign, overspending and target progress are computed from events by pure functions. LiveStore tables are the materialized view of the events, rebuilt from them at any time.
6. **One process, one SQLite file.** The server keeps the event log and the account tables in the same file. Backup is one file.

## The layers of the code

```
src/
  kernel/      branded ids, money, months and days, Actor; imports nothing but effect
  framework/   Action, Handler, Database, Authentication, Observability, sync: event log, sync protocol, LiveStore backend, server stores
  domains/     configuration, transactions (and identity, notifications as needed)
  features/    one folder per group of user actions: contract.ts, steps.ts, handlers.ts
  app/         Api.ts, Tools.ts, Handlers.ts, Routes.ts, LiveSchema.ts, migrations.ts, server.ts
  client/      React app: components (copied designs), pages that connect them to LiveStore, app shell
lint/          house rules, duplicate finder, fan-in check
tools/         small entry-point scripts
```

### Domains

A domain owns some events and tables and the rules about them.

- **Concept modules** hold Schema types, branded values, errors and pure functions, and are shared by the browser and the server. The budget math lives here.
- **`Events.ts`** in each domain holds its LiveStore events, tables and materializers. Materializers are deterministic and may refuse an event that breaks a rule (for example a transfer whose other side is missing), so every device ends up with the same state whatever order events arrived in.
- **Repositories** read and write the budget's store; they are the only place that writes queries. Services orchestrate repositories and concept modules.

### Features, steps and handlers

A feature is a group of things a person can do. `contract.ts` defines each action once (name, input, success, errors); from it come the RPC procedure, the MCP tool and the client types. `steps.ts` holds the body of each action as an Effect that needs only the domain services, the Actor and the current budget. The browser runs the steps against its own store. `handlers.ts` wraps the same steps for RPC and MCP on the server, inside a transaction, so an agent and the phone can never behave differently.

## Sync

- The browser's LiveStore worker pulls and pushes events over the `/sync` RPC (Effect RPC, ndjson). A live pull stays open and gets a heartbeat every 5 seconds.
- The server appends pushes to its event log in SQLite after checking they continue the chain; a push that is behind is told to rebase.
- The server keeps its own LiveStore copy of each budget, synced in-process, which MCP tools and scheduled work read and write.
- A backend id identifies the server's database. A phone that sees a different id, or finds itself ahead of the server (after a restore from backup), clears its copy and syncs fresh.

## The client

React with Mantine. Components in `client/components` take data and callbacks as props and know nothing about storage; Storybook shows every one of them with sample data. Pages read LiveStore queries, compute what the components need with the pure domain functions, and turn callbacks into actions. The app works offline: the service worker keeps the shell, LiveStore keeps the data.

## Observability

One trace per action: in the browser from the action down to `LiveStore.commit`, and on the server from `Sync.Push` down to `sqlite`. Server actions over RPC and MCP trace from the request to SQLite.

## Enforcement and tests

`AGENTS.md` lists what lint enforces and what reviewers check. Tests are `@effect/vitest` with a real in-memory SQLite and in-memory LiveStore, `TestClock` and seeded `TestCrypto`, split into pure, logic, server and component suites at 100% coverage (the copied components are exempt until brought in line), plus Playwright scenarios on desktop Chrome and an iPhone.

## Not built yet

Everything below the tooling: the events, the domains, sync, the server and the wiring of the pages. See the tickets.
