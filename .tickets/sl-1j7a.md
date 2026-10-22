---
id: sl-1j7a
status: closed
deps: []
links: []
created: 2026-10-22T15:01:06Z
type: bug
priority: 2
assignee: Shane Keulen
---
# moon caches typecheck, lint and test against the project's own files only, so changes in kernel, framework or the shared lint config can return a stale pass

moon task kernel:lint lists only packages/kernel/**/* as inputs, and habits:typecheck only apps/habits/**/*. A change in packages/lint (house rules, oxlintrc.json) or in packages/kernel or packages/framework does not invalidate the dependants' cached tasks, and lefthook's affected runs reuse those caches. Fix: each project's moon.yml gets an upstream file group (workspace-relative paths of the packages it consumes, plus the root package.json and bun.lock) added to every task's inputs.


## Notes

**2026-10-22T15:08:20Z**

Follow-up: moon's JavaScript toolchain is on. It infers project dependencies from package.json and hashes each declared dependency's locked version, so the hand-written dependsOn and the bun.lock inputs are gone. Probe test: ^: task deps do not put upstream hashes into a dependant's hash (moon marks them ignored), so the upstream file groups stay.
