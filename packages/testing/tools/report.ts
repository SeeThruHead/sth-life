import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Config, Effect, Layer } from "effect"
import { Command, Flag } from "effect/cli"
import { FetchHttpClient } from "effect/http"
import { CiMetrics } from "../src/report/CiMetrics.ts"
import { report } from "../src/report/Report.ts"

const context = Config.all({
  repo: Config.String("GITHUB_REPOSITORY"),
  workflow: Config.String("GITHUB_WORKFLOW"),
  job: Config.String("GITHUB_JOB"),
  run_id: Config.String("GITHUB_RUN_ID"),
  run_attempt: Config.String("GITHUB_RUN_ATTEMPT").pipe(Config.withDefault("1")),
  sha: Config.String("GITHUB_SHA"),
  ref: Config.String("GITHUB_REF"),
  box: Config.String("CI_BOX").pipe(Config.withDefault(""))
})

const endpoints = Config.all({
  ingest: Config.String("CI_METRICS_URL").pipe(Config.withDefault("https://otlp.sthloc.vip/v1/logs")),
  loki: Config.String("CI_LOKI_URL").pipe(
    Config.withDefault("https://grafana.sthloc.vip/api/datasources/proxy/uid/loki/loki/api/v1/query_range")
  ),
  ingestToken: Config.Redacted("CI_METRICS_TOKEN"),
  readToken: Config.Redacted("CI_GRAFANA_TOKEN")
})

const command = Command.make(
  "report",
  {
    reports: Flag.String("reports").pipe(Flag.withDescription("Folder of the reports the Dagger checks exported")),
    quarantine: Flag.String("quarantine").pipe(Flag.withDescription("The quarantine list, ci/quarantine.json"))
  },
  Effect.fn(function* ({ reports, quarantine }) {
    const metricsEndpoints = yield* endpoints
    const metrics = CiMetrics.layer(metricsEndpoints).pipe(Layer.provide(FetchHttpClient.layer))
    const runContext = yield* context
    yield* report(reports, quarantine, runContext).pipe(Effect.provide(metrics))
  })
).pipe(Command.withDescription("Send the CI run's task, test failure, flake and quarantine events to the homelab"))

command.pipe(Command.run({ version: "1.0.0" }), Effect.provide(BunServices.layer), BunRuntime.runMain)
