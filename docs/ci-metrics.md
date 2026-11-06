# CI metrics

Every boat workflow reports what its checks did to the homelab, so agents can see which tasks are slow, how often the
moon cache hits, which tests fail and which ones flake. The homelab owns the ingest, Loki, the "CI for agents" Grafana
dashboard and the queries agents use (`~/.agents/rules/ci-metrics.md`); boat-ci reports each job's wait, duration,
result and memory on its own. This repo reports what only it knows: its moon tasks and its tests.

## How a run reports

1. `scripts/ci/check <name> <flags>` runs `dagger call check` and exports its reports folder to `.ci-reports/<name>`
   (`check`, `e2e`), prints the check's log, then exits with the check's status. The check never fails inside Dagger,
   so a red check still hands back its reports. Each call carries the run id, attempt and time, so a rerun is never
   answered from Dagger's cache.
2. Inside the check, `CI=true` and `CI_REPORTS=/reports` turn on the CI settings in `packages/testing` (`withCi`):
   vitest retries a failing test twice, skips the quarantined tests, and writes one report per app, moon task and
   suite (`vitest/<app>.<task>.<suite>.json`). Playwright writes its JSON report (`playwright/<app>.json`). After each
   `moon run`, moon's `runReport.json` is kept as `moon/check.json` or `moon/e2e.json`.
3. The last step of every workflow, `scripts/ci/report` (`if: always()`), runs `dagger call report`, which runs
   `packages/testing/tools/report.ts`: it turns the folder into events and sends them in one OTLP/HTTP JSON request
   to `https://otlp.sthloc.vip/v1/logs` with `CI_METRICS_TOKEN`. When the ingest can't be reached, the step says so
   and the run keeps its own result.

## What is reported

The resource has one attribute, `service.name = "ci"`, which is the only Loki label. Everything else is on each
record: `kind`, `repo`, `workflow`, `job`, `run_id`, `run_attempt`, `sha`, `ref`, `box`, and per kind:

| kind           | one per                                                       | attributes                                                                                                                  |
| -------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `task`         | moon task in the run                                          | `app`, `task`, `status` (passed, failed, skipped), `cached` (true, false), `duration_ms`                                    |
| `test_failure` | failed test, or test file that failed to load (test `(file)`) | `app`, `task`, `project`, `file`, `test` (full name), `error` (first line without terminal colours, at most 300 characters) |
| `flake`        | flaky test                                                    | `app`, `task`, `project`, `file`, `test`, `how`                                                                             |
| `quarantined`  | quarantined test that was skipped                             | `app`, `project`, `file`, `test`                                                                                            |

`project` is the vitest suite (`pure`, `logic`, `server`, `components`, or the package's name) or the Playwright project (`desktop`, `iphone`), so the same test failing in two projects is two events. It is also in the record's text, and each record in a batch is a nanosecond apart: Loki drops a record whose time and text match another in the stream (attributes don't count), so two identical records would collapse into one.

Never move `sha`, `test` or `run_id` onto the resource: they would become Loki labels.

A flake is found two ways:

- `how=retry`: vitest or Playwright passed the test on a retry.
- `how=rerun`: a task ran (not from the cache) and passed, and Loki has `test_failure` events for the same app, task
  and commit from an earlier run. Each one becomes a flake, once. A cached task proves nothing about its tests, so a
  failure is never cleared by one. The lookup reads Loki through Grafana's datasource proxy with `CI_GRAFANA_TOKEN`
  (a viewer token).

## Quarantine

A test that flakes 3 or more times in 14 days is quarantined: it is added to `ci/quarantine.json`, a normal commit.
Each entry is `{ "app", "file", "test", "since", "reason" }`, where `app` is the moon project id, `file` the test
file relative to that project and `test` the full name as vitest prints it (`describe > test`). In CI, vitest skips
the listed tests of that app (by full name), and every run sends a `quarantined` event for each one it skipped, so
none is forgotten. Quarantine covers vitest tests; a flaky end-to-end scenario is fixed instead. Skipping a test can
drop the suite below full coverage, which shows as a coverage warning on the run (it does not fail the check): fix the test
rather than leave it quarantined.

To bring a test back, fix it, remove its entry, and it must pass 10 runs that weren't served from the cache
(`task` events with `cached=false` for its task, and no `test_failure` or `flake` for it in them).

## Trying it

`bun packages/testing/tools/report.ts --reports <folder> --quarantine ci/quarantine.json` sends a folder by hand. It
reads the run from `GITHUB_REPOSITORY`, `GITHUB_WORKFLOW`, `GITHUB_JOB`, `GITHUB_RUN_ID`, `GITHUB_RUN_ATTEMPT`,
`GITHUB_SHA`, `GITHUB_REF` and `CI_BOX`, the tokens from `CI_METRICS_TOKEN` and `CI_GRAFANA_TOKEN`, and
`CI_METRICS_URL` and `CI_LOKI_URL` point it somewhere else than the homelab. `packages/testing/fixtures/reports` is a
folder to try it on.
