import { dag, Container, Directory, Secret, object, func } from "@dagger.io/dagger"

const withMoonCache = (container: Container, token?: Secret): Container =>
  token ? container.withSecretVariable("MOON_CACHE_TOKEN", token) : container

const keepRunReport = (name: string): string =>
  `cp .moon/cache/runReport.json /reports/moon/${name}.json 2>/dev/null || true`

@object()
export class SthLifeCi {
  /**
   * Run one app's full check (typecheck, lint, format, tests) inside the monorepo.
   * With a moon cache token, tasks already run for the same inputs are served from the shared cache.
   * moonCache is moon's cache mode: read-write (default), write (run everything, refresh the cache; the nightly job), read, off.
   * Returns the reports folder: moon's run reports, the vitest and Playwright reports, log.txt and status (the check's exit status),
   * so a failing check still reports. run names the CI run and attempt, so a rerun is never answered from Dagger's cache.
   */
  @func()
  check(
    source: Directory,
    app: string,
    moonCacheToken?: Secret,
    moonCache = "read-write",
    endToEnd = true,
    checks = true,
    run = ""
  ): Directory {
    const base = dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", source, {
        exclude: [".git", "**/node_modules", "**/.data*", "**/.env*", "**/dist", "**/coverage", "dagger/sdk", ".moon/cache", ".ci-reports"]
      })
      .withWorkdir("/repo")
      .withEnvVariable("CI", "true")
      .withEnvVariable("MOON_TOOLCHAIN_FORCE_GLOBALS", "true")
      .withEnvVariable("MOON_CACHE", moonCache)
      .withEnvVariable("PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT", "120000")
      .withExec([
        "sh",
        "-c",
        "apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates"
      ])
      .withExec(["git", "config", "--global", "--add", "safe.directory", "/repo"])
      .withExec(["sh", "-c", "git init -q -b main && git add -A && git -c user.name=ci -c user.email=ci@localhost commit -q --no-verify -m source"])
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts"])
      .withExec(["bun", "run", "patch"])
      .withExec(["sh", "-c", `cd apps/${app} && if grep -q '"browsers:install"' package.json; then bun run browsers:install; fi`])
    const steps = [
      "status=0",
      checks ? `bun run moon run ${app}:check || status=$?; ${keepRunReport("check")}` : "",
      endToEnd
        ? `if [ "$status" -eq 0 ] && grep -q '^  e2e:' apps/${app}/moon.yml; then bun run moon run ${app}:e2e || status=$?; ${keepRunReport("e2e")}; fi`
        : "",
      'echo "$status" > /reports/status'
    ].filter((step) => step !== "")
    return withMoonCache(base, moonCacheToken)
      .withEnvVariable("CI_REPORTS", "/reports")
      .withEnvVariable("CI_RUN", run)
      .withExec(["bash", "-c", `mkdir -p /reports/moon\nrun() {\n${steps.join("\n")}\n}\nrun 2>&1 | tee /reports/log.txt`])
      .directory("/reports")
  }

  /**
   * Send a CI run's events (moon tasks, failed tests, flakes, quarantined tests) to the homelab's CI metrics ingest.
   * reports is the folder of exported check folders (.ci-reports); the rest describes the run.
   */
  @func()
  async report(
    source: Directory,
    reports: Directory,
    metricsToken: Secret,
    grafanaToken: Secret,
    repo: string,
    workflow: string,
    job: string,
    runId: string,
    runAttempt: string,
    sha: string,
    ref: string,
    box = ""
  ): Promise<string> {
    const manifests = dag.directory().withDirectory("/", source, {
      include: ["package.json", "bun.lock", "apps/*/package.json", "packages/*/package.json", "patches/**"]
    })
    return dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", manifests)
      .withWorkdir("/repo")
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts", "--filter", "@sth-life/testing"])
      .withDirectory("/repo/packages/testing", source.directory("packages/testing"), { exclude: ["node_modules", "coverage"] })
      .withFile("/repo/ci/quarantine.json", source.file("ci/quarantine.json"))
      .withDirectory("/reports", reports)
      .withEnvVariable("GITHUB_REPOSITORY", repo)
      .withEnvVariable("GITHUB_WORKFLOW", workflow)
      .withEnvVariable("GITHUB_JOB", job)
      .withEnvVariable("GITHUB_RUN_ID", runId)
      .withEnvVariable("GITHUB_RUN_ATTEMPT", runAttempt)
      .withEnvVariable("GITHUB_SHA", sha)
      .withEnvVariable("GITHUB_REF", ref)
      .withEnvVariable("CI_BOX", box)
      .withSecretVariable("CI_METRICS_TOKEN", metricsToken)
      .withSecretVariable("CI_GRAFANA_TOKEN", grafanaToken)
      .withExec(["bun", "packages/testing/tools/report.ts", "--reports", "/reports", "--quarantine", "ci/quarantine.json"])
      .stdout()
  }
}
