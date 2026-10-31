# Suite architecture

How the life apps run together and talk to each other. Decided 2026-10-24. The runner, platform services and event bus are built; production runs habits and wish-farm together in the `life` container.

There are two frameworks, with different jobs:

- **The platform** (the runner): runs apps, gives them their input and output, keeps one app's failure away from the others, and carries events between them. This document is mostly about it.
- **The application framework** (`packages/framework`): what an app is built from, so a feature is mostly domain behaviour. It has actions, handlers, identity (users, sign-in, sessions, agent tokens, core preferences, an app's own settings), the account feature, forms, LiveStore sync, the outbox and trace tests, and `Life.app`, which assembles an app from its declaration (`app/Definition.ts`: the merged API group in `app/Api.ts`, the toolkits, handler layers, domains, deliverers and jobs). Each feature exports its RPC group and toolkit from `contract.ts` and its handler layers from `handlers.ts`; an app has no `Routes.ts`, `Handlers.ts` or `Tools.ts` of its own. What it still lacks is the client machinery each app repeats; see `engineering-philosophy.md`.

## Why a modular monolith

This is the guiding constraint for the whole design (Shane, 2026-10-24). Production runs the apps as modules in one shell, but every app must stay deployable on its own: splitting them into one container each, joined by a bus that runs as its own service, changes only platform code, never an app's domains and never the framework. That is why apps share nothing but published events and public RPC, why each app owns its database, sign-in and settings, and why the bus is a platform service rather than a library the apps call. Anything that would need a shared server once the apps are split (a shared user service, a shared session, a shared database) does not belong in the design.

It models how a group of related apps would be built at work: an admin area of several apps, some with their own front end, one that needs to scale and others that don't, decoupled from each other's deploys once split, with moon deciding which container a change rebuilds. sth-retro is a different shape (one app whose modules turn on and off), though close enough that it could follow the same pattern.

## Apps and the runner

An app is a value in Effect code: its name, its migrations, its routes, and the services it needs. The runner is a function that takes a list of apps and the port for each, and runs them. Running one app and running five are the same call:

```ts
Runner.run([habits, wishFarm, budget, meals, projects], {
  ports: { habits: 3001, "wish-farm": 3002, budget: 3003, meals: 3004, projects: 3005 }
})
```

- **One image, one container, one process.** Environment configuration says which apps are on. An app that is off is not loaded and opens no port.
- **Every app has its own subdomain** (`habits.sthloc.vip`, `wish-farm.sthloc.vip`), always. Each app listens on its own port; Traefik sends each hostname to its port on the one container. Apps never see their hostname, and nothing is served under a path prefix.
- **Every app has its own folder**, `/data/<app>/`, holding its database (LiveStore's server stores are in memory, rebuilt from it). Nothing else lives there: settings come from the environment.
- **Every app has its own environment variables, named with its prefix**: the platform takes the prefix from the app's name (`habits` reads `HABITS_*`, `wish-farm` reads `WISH_FARM_*`) and hands the app only those, with the prefix removed, so habits reads `HABITS_OIDC_CLIENT_ID` as `OIDC_CLIENT_ID`. An app never sees another app's variables or the runner's own. Split into one container per app, each container gets the same variables without the prefix, and the app code doesn't change. Settings sit in the stack's compose file and secrets in env files on the host (`env_file`), twelve-factor style.
- **Sign-in stays per app.** Each app does its own Pocket ID login and keeps its own users. Separate subdomains give each app its own cookies.

### Failures stay inside the app

Each app runs in its own fiber and scope. When an app fails, starting or running, the runner catches the error or defect, logs it with the app's name, marks the app down in its health check and restarts it with growing back-off. The other apps carry on.

This only covers what passes through Effect. A blocked event loop, running out of memory or a native crash still takes the process, and every app in it, down. If an app ever needs more isolation than that, it runs in its own container with the same code.

## What the platform provides

Input and output are platform services. An app asks for services; the runner decides what backs them, each limited to that app:

- **SQL**: the runner opens the app's own database file, runs the app's migrations, and gives the app a `SqlClient` for that file only. The app owns its tables and migrations; the platform owns the connection and never queries the app's tables. No two apps share a client.
- **Files**: a `FileSystem` that refuses any path outside the app's folder and its client files (`CLIENT_DIR`), and makes temporary files in the app's folder.
- **Outbound HTTP**: an `HttpClient` that traces every call with the app's name.
- **Configuration** read only from the app's own prefixed environment variables, plus crypto, the clock and the trace exporter (one per process; every span carries the app's name).
- **Notifications** (decided, not built yet): the platform gives each app a `Notifier`; the app calls `notify(person, { title, body, link, actions })` and never handles push keys or delivery. A person is their OIDC identity. Each app is its own origin, so a phone's push subscription belongs to one app: the platform keeps each app's subscriptions in that app's folder and sends with one shared set of push keys, and a notification arrives under that app's icon and opens that app. Habits' push code (subscriptions, sending) moves here; asking the browser for permission stays a client piece every app uses, and what to notify about (habit reminders, a Bank Feed summary) stays in the app.
- **The event bus** (below).
- **Time travel**, only in a sandbox (`TIME_TRAVEL=true`, never in production): the runner gives every app one clock (`TimeTravel` in the framework) that reads real time plus an offset saved in `time-travel.json` in the data folder, so a restart keeps the date and every app sees the same day. `POST /time-travel {"to": "2026-11-30"}` on any app, signed in, moves it forward to that day at the same time of day in the person's zone (`GET` reads it; both answer 404 when travel is off). Travel only goes forward, because events carry their dates; going back means a fresh data folder. A jump runs, before it answers, every job that would have run in between: jobs on a cron are declared with `Jobs.onCron`, which runs them on the cron and right after each travel, and the workflow worker resumes what became due. Sleeps stay real.

App code then never knows it runs on Bun or SQLite, and tests provide in-memory versions of the same services.

## The event bus

Apps tell each other what happened with published events, carried by the platform.

**Published events are a public contract**, separate from an app's LiveStore events. LiveStore events are private and change with the app; published events are versioned schemas (`v1.WishBought`) that only grow and never change meaning. When a change should be announced, the app writes its own events and the published event in the same transaction.

**How an event travels:**

1. **Outbox (the publishing app owns it).** The published event is written to the app's outbox in the same transaction as the change, with its id (a UUIDv7) made there.
2. **Relay (the platform).** The relay sends the app's outbox, in order, to the bus log, and deletes an outbox row only after the bus log confirms it saved that event. Anything still in the outbox is sent again, whatever happened before; the relay never gives up on a row.
3. **Bus log (the platform owns it).** One append-only store in `/data/bus`, outside every app. It refuses an event id it already has and answers that it has it, so a resent event is stored once. It numbers each app's events in order as it saves them.
4. **Delivery.** When the bus saves events it tells subscribers in memory, and each reads what it hasn't handled with one indexed read of the bus log. A subscriber also checks every few seconds, so a missed notice only delays it. A subscriber that is behind (after a restart, a crash, or being switched on) reads the log in batches until it has caught up.
5. **Subscriber (owns its position).** Each subscribing app keeps, in its own database, how far it has handled each publisher's events, and saves the new position in the same transaction as the changes the events cause. Work that leaves the database (a call to YNAB, a push) goes into the subscriber's own outbox.

Nothing is lost and nothing is handled twice. An event the bus never confirmed is still in the outbox and is sent again; one it has is refused as a duplicate; a subscriber whose work didn't commit still has its old position and reads the event again; one whose work committed has moved past it. No app ever reads another app's database to catch up, and a subscriber catches up even while the publisher is off.

- The bus log is kept forever for now, so an app switched on later can replay everything. Trim it only once its size matters.
- Events are in order within each publisher. There is no order across publishers.
- In code: an app publishes with `Publisher.publish(topic, payload)` inside its transaction and subscribes with `subscribe(publisher, [on(topic, handle)])` (`packages/framework`: `Publisher.ts`, `Subscriptions.ts`, `Relay.ts`, `BusRepo.ts`, tables `framework_bus_outbox` and `framework_bus_positions`). The platform adds those tables to every app, runs its relay (every 200 ms) and owns the bus log (`packages/platform/src/BusLog.ts`; `/data/bus/bus.db`, or `bus.db` in the app's folder when it runs alone). Topics are `defineTopic(name, schema)`.
- This is the outbox pattern with at-least-once sending and duplicates dropped at the receiver, the same guarantees as Kafka with stored consumer offsets or Azure Service Bus duplicate detection. Only the bus's delivery would change if apps ever ran in separate containers.

## Work that leaves the database

Calls to other systems (YNAB, web push) go through the framework's general outbox (`Outbox.enqueue(topic, payload)` with a `deliverer` per topic, table `framework_outbox`), queued in the same transaction as the change that needs them. A worker delivers due jobs one at a time. A job is never taken off the queue when read: it is marked delivered only after its deliverer succeeds; a failure records the error and waits longer each time (30 s doubling, 8 attempts), and a job that gives up stays in the table with its last error.

Delivery is at least once, so every deliverer is idempotent. A crash after the other system acted but before the job is marked delivered runs it again, so a deliverer describes the state to reach, not a step to take: it reads the other system, applies only what still differs, and reads back. Where the other system has no idempotency key (YNAB's scheduled transactions don't), the deliverer marks what it creates (Wish Farm's memo `Wish Farm: <wish id>`) so a repeat finds it instead of creating it twice.

## How apps talk to each other

- **Events for what happened.** An app that needs another app's data keeps its own read-only copy, built from that app's events, and reads it whenever it likes, even while the other app is off.
- **A read is always a copy; only a command is consistent** (Shane, 2026-10-25). Anything read from derived tables is already out of date when the reader acts on it, whether it came from the reader's own event copy or from the owner over RPC. A command that checks the owner's rules and appends events in one transaction is not. So:
  1. **Reads are for showing and for choosing what to ask.** A caller reads, locally or through a query, to show something or to decide what to request, never to conclude that something is allowed. When its request rests on what it saw, the command carries that as a precondition (the version it read), and the owner refuses with "changed since you looked"; the owner never trusts the caller's copy.
  2. **A decision that depends on another app's state is a command to that app.** The owner's handler checks its own rules against its current state and either appends events or refuses, in one transaction on its server store (Bank Feed asks Budget to clear a transaction; Budget refuses if it is reconciled). Every command carries a caller-chosen id (a UUIDv7): the owner records it in the same transaction as the events, and a repeat returns the first answer instead of appending again, since outbox and network retries are at least once. The framework's command actions do this keying; handlers don't write it. A caller that sends a command after a change of its own sends it through its outbox, never inside its own transaction.
  3. **A rule that must hold across offline devices is checked again where the event is applied.** A phone's offline events land after a server command once it reconnects, so the check is part of applying the event (applying it deterministically marks it refused), not a handler check, and gives the same outcome on every device.
  4. **Query RPC is only for a summary too big to send as events**, and promises nothing about freshness. Public commands and queries live in the app's public contract package and only grow; internal RPC changes freely.
- **Endpoints speak the owner's concepts.** An endpoint makes sense with no particular caller in mind. The owner offers no endpoint for a decision that belongs to a caller (Budget has no `canAffordWish`). Wish Farm reads the balance to plan and to choose what to ask for; anything that must not overspend is a command Budget can refuse (assign these dollars). An owner may offer a summary of its own data when the data is too big to send (a trading app answering "has this person traded riskily in the last six months?" rather than sending six months of trades).
- **Apps never import each other's code.** They share only each app's public contract package: its public RPC and its published event schemas.

## Three surfaces, three rules

| Surface | Who uses it | Rule |
|---|---|---|
| Internal: LiveStore events and tables, the internal RPC group | The slice's own browser and server | Change freely; they ship together (the new-version check reloads the page). LiveStore events must stay readable, since they are replayed. |
| MCP tools | Claude and other agents | Built from the slice's own actions, chosen per action; change with the app. Agents read the tool list and descriptions on each connection, so a change reaches them by itself; descriptions must stay accurate. |
| Between slices: published events, public RPC | Other apps | Stable: only grows, never renamed or given a new meaning. Lives in the app's public contract package. |

- **Every interaction is a LiveStore event committed on the device**, as habits does: the action runs in the browser against the local store and the events sync. Wish Farm still loads and saves its plan through server calls and moves to this model with the framework work.
- **The internal RPC group is small:** only what must run on the server (API tokens, calls to outside services such as YNAB). It is called through the app's `RpcClient`.
- **Plain HTTP routes** are only for what can't be RPC (Pocket ID redirects, the session cookie, the browser's trace relay, health, static files), and the framework owns them.

## Getting there

1. Done: each app is an app definition (`apps/<app>/src/app/Definition.ts`), and its `server.ts` runs it alone.
2. Done: the runner and the platform services; `apps/suite` runs habits on 3001 and wish-farm on 3002 in one process.
3. Done: the event bus. No app publishes anything yet; the first published events come with the first cross-app feature.
4. Done (2026-10-24): one image and one homelab stack (`life`): one container, a Traefik router per app, each app's data in `/home/sth/docker-apps/life/data/<app>/` and its settings as prefixed variables in the stack. The habits and wish-farm stacks are retired.
