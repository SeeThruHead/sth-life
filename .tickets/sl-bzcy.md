---
id: sl-bzcy
status: closed
deps: [sl-0gvt]
links: []
created: 2026-10-24T14:44:51Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-fn6y
---
# Framework step 3: server assembly from module calls (define actions with handlers and which are MCP tools, jobs, LiveStore schema, migrations) replacing each app's Routes, Api, Tools and Handlers; wish-farm first, then habits


## Notes

**2026-10-25T17:57:04Z**

Design after a type spike against effect 4.0.5 (life-architect, 2026-10-25). A handler can't build its own RPC or tool layer generically: inside generic code TypeScript defers Rpc.ToHandlerFn, so binding a handler to its rpc needs a cast, which the house rules ban (tried a generic Handler-to-layer function and a builder inside Action.define; both fail). What type-checks with no casts or any: each feature's contract exports its group (RpcGroup.make(A.rpc, ...)) and toolkit (Toolkit.make(A.tool, ...)); its handlers module exports group.toLayer({ A: a.run, ... }) and toolkit.toLayer(Effect.all({ A: Transport.tool(a), ... })), so Effect checks each record is complete; the app declares api: PlanApi.merge(BudgetApi, AccountApi), the same merge the browser client uses, and handlers: Layer.mergeAll(...); Life.app<R>({ api: RpcGroup<R>, handlers: Layer<Rpc.ToHandler<R>>, ... }) ties them, and at the call site a missing handler fails to compile. Life.app takes over Routes.ts in every app (RPC and MCP servers, sync, account and OIDC routes, session cookie named after the app, telemetry relay, health, static client, outbox and deliverers, admin backup); app/Api.ts, Tools.ts, Handlers.ts and Routes.ts go away. The account feature (contract, handlers, sessions, AccountRoutes, OidcRoutes) moves into the framework as one more feature; habits passes a new-user hook (seed dashboards) and extends its preferences.

**2026-10-25T18:23:13Z**

Done on sk/server-assembly (2026-10-25): Life.app (services, endpoints, routes, assemble, app stages; live, welcome, standardPreferences), the account and admin features as framework features with groups, toolkits and handler layers, and all three apps (wish-farm, budget, habits) assembled by it. Each app keeps app/Api.ts (the merged group the client uses) and app/Definition.ts (its declaration). Docs updated: root architecture.md and each app's AGENTS.md.
