---
id: sl-bu2o
status: closed
deps: []
links: []
created: 2026-11-20T17:43:52Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Lint runs on Bun so a host with Node 20 can lint

tether's review box has Node 20.19.2. The lint scripts ran `effect-tsgo` through its Node shebang, so oxlint loaded `packages/lint/house-rules.ts` under Node 20, which cannot load `.ts` (`ERR_UNKNOWN_FILE_EXTENSION`). oxlint reports that as "Failed to parse oxlint configuration file", which failed `budget-legacy:lint` in the pre-push hook during tether's push step. Every lint script and `lint:staged` now run `bun --bun effect-tsgo ...`.

## Notes

**2026-11-20** Reproduced on a fresh clone of main with Node 20.19.2 first on PATH: `budget-legacy:lint` fails with `ERR_UNKNOWN_FILE_EXTENSION` on `house-rules.ts`. With the change, `moon run :lint lint:test --cache off` under Node 20 passes all 19 lint tasks and the house-rule fixture test.
