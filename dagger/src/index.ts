import { dag, Container, Directory, Secret, object, func } from "@dagger.io/dagger"

const withMoonCache = (container: Container, token?: Secret): Container =>
  token ? container.withSecretVariable("MOON_CACHE_TOKEN", token) : container

@object()
export class SthLifeCi {
  /**
   * Run one app's full check (typecheck, lint, format, tests) inside the monorepo.
   * With a moon cache token, tasks already run for the same inputs are served from the shared cache.
   * moonCache is moon's cache mode: read-write (default), write (run everything, refresh the cache; the nightly job), read, off.
   * concurrency caps how many moon tasks run at once (default 2), so type-aware lint and the test suites don't all hold memory together.
   */
  @func()
  async check(
    source: Directory,
    app: string,
    moonCacheToken?: Secret,
    moonCache = "read-write",
    endToEnd = true,
    checks = true,
    concurrency = 2
  ): Promise<string> {
    const base = dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", source, {
        exclude: [".git", "**/node_modules", "**/.data*", "**/.env*", "**/dist", "**/coverage", "dagger/sdk", ".moon/cache"]
      })
      .withWorkdir("/repo")
      .withEnvVariable("CI", "true")
      .withEnvVariable("MOON_TOOLCHAIN_FORCE_GLOBALS", "true")
      .withEnvVariable("MOON_CACHE", moonCache)
      .withEnvVariable("MOON_CONCURRENCY", String(concurrency))
      .withEnvVariable("GOMEMLIMIT", "1800MiB")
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
    return withMoonCache(base, moonCacheToken)
      .withExec([
        "sh",
        "-c",
        [
          checks ? `bun run moon run ${app}:check` : "true",
          endToEnd ? `if grep -q '^  e2e:' apps/${app}/moon.yml; then bun run moon run ${app}:e2e; fi` : "true"
        ].join(" && ")
      ])
      .stdout()
  }
}
