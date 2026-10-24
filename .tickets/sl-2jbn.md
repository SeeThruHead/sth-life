---
id: sl-2jbn
status: closed
deps: []
links: []
created: 2026-10-24T00:05:05Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-smlr
tags: [framework, generator]
---
# Generator: scaffold a new life app (shell from a template, not copied from habits)

Scaffolding apps/wish-farm by copying apps/habits and stripping it took a long time and leaves habits-specific code to hunt down. Build a generator (bun script under tools/ or packages/, driven by name, port, and title) that writes a new app with: package.json at the pinned versions, moon.yml with upstream and pure groups, tsconfig, .oxlintrc, Dockerfile, Gitea workflow, identity domain, account feature, OIDC and password login, LiveStore sync wiring, FoldKit shell with theme and Settings, Storybook, vitest configs at 100% coverage, e2e harness with trace checks. Before generating, move what every app repeats into packages/framework (identity, AccountRoutes, OidcRoutes, SyncRoutes, TelemetryRoutes, HttpTracing, client ApiClient/AppVersion/LocalStore/Telemetry, theme and base components) so the generator writes little code. wish-farm's shell (sl-crb3) is the first output to compare against.

## Acceptance Criteria

Generating a throwaway app passes bun run check and its e2e getting-started scenario with no hand edits; wish-farm and projects (sl-gcpg) come from it.


## Notes

**2026-10-24T00:07:18Z**

Shane 2026-10-24: generator first, framework extraction later and separately. A perfect framework leaves only domain code in an app, with nothing to copy or generate; we are not there yet. So: strip apps/wish-farm into the clean example app (no habits leftovers, no dead code, no debt, the way we build with FoldKit), get it fully green (100% coverage, every test flipped, e2e traces read), then turn it into the generator's template and regenerate wish-farm from it.

**2026-10-24T00:16:41Z**

Mutation testing: project config is CI-shaped (Stryker default concurrency, one vitest worker per sandbox in vitest.mutation.config.ts, command runner because Stryker's vitest runner can't load under Bun and our suites need Bun). On Shane's laptop run it throttled: nice -n 19 bun run test:mutation --concurrency 2. Never start a heavy job unthrottled locally.

**2026-10-24T14:44:52Z**

2026-10-24 Shane: no generator. Superseded by the framework epic sl-fn6y: apps will hold only domain code, so there is nothing to generate.
