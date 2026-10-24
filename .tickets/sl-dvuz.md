---
id: sl-dvuz
status: open
deps: []
links: []
created: 2026-10-24T00:39:37Z
type: task
priority: 3
assignee: Shane Keulen
parent: sl-smlr
tags: [lint, tests]
---
# packages/lint: fanIn.ts and layout.ts have no coverage inside their own package (only exercised from app suites)

packages/lint/vitest.config.ts covers duplicates.ts and typeOnly.ts only. fanIn.ts is 0% and layout.ts ~77% when measured in the package; they are tested indirectly by apps/habits lint tests. Move or add tests in packages/lint so the shared rules are proven where they live, then add them to the coverage include.

