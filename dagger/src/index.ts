import { dag, Container, Directory, Secret, object, func } from "@dagger.io/dagger"

const chromeSandboxNeedsNamespacesSeccompBlocks = { insecureRootCapabilities: true }

const chromeFromCache = `bun -e 'await Bun.write("/tmp/chrome.deb", await fetch(process.env.FILES_CACHE + "/google-dl/linux/direct/google-chrome-stable_current_amd64.deb"))' && apt-get install -y -qq /tmp/chrome.deb >/dev/null && rm /tmp/chrome.deb`

const browsersFromCache = `${chromeFromCache} && (cd apps/habits && bunx playwright install --with-deps webkit)`

const withMoonCache = (container: Container, token?: Secret): Container =>
  token ? container.withSecretVariable("MOON_CACHE_TOKEN", token) : container

const withGovernor = (container: Container, governor: string): Container =>
  governor
    .split(/[\s,]+/)
    .filter((pair) => pair.startsWith("CI_GOVERNOR_") && pair.includes("="))
    .reduce(
      (next, pair) => next.withEnvVariable(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)),
      container
    )

const sampler = [
  "mkdir -p /reports/governor",
  `( while :; do printf '%s|%s|%s|%s|%s\\n' "$(date +%s)" "$(awk '/MemAvailable/{print $2}' /proc/meminfo)" "$(head -1 /proc/pressure/cpu 2>/dev/null)" "$(head -1 /proc/pressure/memory 2>/dev/null)" "$(head -1 /proc/pressure/io 2>/dev/null)"; sleep 2; done ) >> /reports/governor/samples.txt 2>/dev/null &`,
  "sampling=$!"
]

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
   * Every test run is admitted by the governor (packages/testing/src/Governor.ts) and moon runs as many tasks at once as its
   * profile allows; governor overrides it with CI_GOVERNOR_* settings (for the capacity hill climb), and capacity "enforce"
   * fails the check when memory, memory pressure or test timeouts crossed the limits in packages/testing/src/Pressure.ts.
   */
  @func()
  check(
    source: Directory,
    app: string,
    moonCacheToken?: Secret,
    moonCache = "read-write",
    endToEnd = true,
    checks = true,
    run = "",
    governor = "",
    capacity = "report",
    npmRegistry = "https://registry.npmjs.org/",
    aptMirror = "",
    filesCache = "",
    moonRegistry = ""
  ): Directory {
    const base = dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", source, {
        exclude: [
          ".git",
          "**/node_modules",
          "**/.data*",
          "**/.env*",
          "**/dist",
          "**/coverage",
          "dagger/sdk",
          ".moon/cache",
          ".ci-reports"
        ]
      })
      .withWorkdir("/repo")
      .withEnvVariable("CI", "true")
      .withEnvVariable("NPM_CONFIG_REGISTRY", npmRegistry)
      .withEnvVariable("APT_MIRROR", aptMirror)
      .withEnvVariable("FILES_CACHE", filesCache)
      .withEnvVariable("PLAYWRIGHT_DOWNLOAD_HOST", filesCache === "" ? "" : `${filesCache}/playwright`)
      .withEnvVariable("MOON_BUILTIN_REGISTRY_HOST", moonRegistry)
      .withEnvVariable("MOON_TOOLCHAIN_FORCE_GLOBALS", "true")
      .withEnvVariable("MOON_CACHE", moonCache)
      .withEnvVariable("PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT", "120000")
      .withEnvVariable("PLAYWRIGHT_BROWSERS_PATH", "/ms-playwright")
      .withExec([
        "sh",
        "-c",
        '[ -z "$APT_MIRROR" ] || sed -i "s#http://deb.debian.org#$APT_MIRROR#g" /etc/apt/sources.list.d/debian.sources && apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates'
      ])
      .withExec(["git", "config", "--global", "--add", "safe.directory", "/repo"])
      .withExec([
        "sh",
        "-c",
        "git init -q -b main && git add -A && git -c user.name=ci -c user.email=ci@localhost commit -q --no-verify -m source"
      ])
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts"])
      .withExec([
        "sh",
        "-c",
        `if grep -q '"browsers:install"' apps/${app}/package.json; then if [ -n "$FILES_CACHE" ]; then ${browsersFromCache}; else cd apps/${app} && bun run browsers:install; fi; fi`
      ])
      .withExec(["sh", "-c", "mkdir -p /reports /ms-playwright && chown -R bun:bun /repo /reports /ms-playwright"])
      .withUser("bun")
    const targets = (which: string) => `"$(cd packages/testing && bun run --silent check:targets ${app} ${which})"`
    const unprivileged = [
      "status=0",
      "echo 1000 > /proc/self/oom_score_adj 2>/dev/null || true",
      ...sampler,
      'concurrency="$(cd packages/testing && bun run --silent capacity:concurrency)"',
      'echo "moon runs at most $concurrency tasks at once"',
      checks
        ? `plain=${targets("plain")}; bun run moon run $plain --concurrency "$concurrency" || status=$?; ${keepRunReport("check")}`
        : "",
      'kill "$sampling" 2>/dev/null || true',
      'echo "$status" > /reports/status'
    ].filter((step) => step !== "")
    const inBrowser = [
      'status="$(cat /reports/status)"',
      "echo 1000 > /proc/self/oom_score_adj 2>/dev/null || true",
      ...sampler,
      'concurrency="$(cd packages/testing && bun run --silent capacity:concurrency)"',
      checks
        ? `browser=${targets("browser")}; if [ -n "$browser" ]; then bun run moon run $browser --concurrency "$concurrency" || status=$?; ${keepRunReport("browser")}; fi`
        : "",
      endToEnd
        ? `if [ "$status" -eq 0 ] && grep -q '^  e2e:' apps/${app}/moon.yml; then bun run moon run ${app}:e2e --concurrency "$concurrency" || status=$?; ${keepRunReport("e2e")}; fi`
        : "",
      'kill "$sampling" 2>/dev/null || true',
      `(cd packages/testing && bun run --silent capacity:summary /reports ${capacity === "enforce" ? "enforce" : "report"}) || status=1`,
      'echo "$status" > /reports/status'
    ].filter((step) => step !== "")
    const script = (steps: ReadonlyArray<string>, tee: string) =>
      `mkdir -p /reports/moon\nrun() {\n${steps.join("\n")}\n}\nrun 2>&1 | ${tee} /reports/log.txt`
    return withGovernor(withMoonCache(base, moonCacheToken), governor)
      .withEnvVariable("CI_REPORTS", "/reports")
      .withEnvVariable("CI_RUN", run)
      .withExec(["bash", "-c", script(unprivileged, "tee")])
      .withExec(["bash", "-c", script(inBrowser, "tee -a")], chromeSandboxNeedsNamespacesSeccompBlocks)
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
    box = "",
    npmRegistry = "https://registry.npmjs.org/"
  ): Promise<string> {
    const manifests = dag.directory().withDirectory("/", source, {
      include: ["package.json", "bun.lock", "apps/*/package.json", "packages/*/package.json", "patches/**"]
    })
    return dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", manifests)
      .withWorkdir("/repo")
      .withEnvVariable("NPM_CONFIG_REGISTRY", npmRegistry)
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts", "--filter", "@sth-life/testing"])
      .withDirectory("/repo/packages/testing", source.directory("packages/testing"), {
        exclude: ["node_modules", "coverage"]
      })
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
      .withExec([
        "bun",
        "packages/testing/tools/report.ts",
        "--reports",
        "/reports",
        "--quarantine",
        "ci/quarantine.json"
      ])
      .stdout()
  }
}
