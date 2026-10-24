import { dag, Container, Directory, Secret, object, func } from "@dagger.io/dagger"

const withMoonCache = (container: Container, token?: Secret): Container =>
  token ? container.withSecretVariable("MOON_CACHE_TOKEN", token) : container

@object()
export class SthLifeCi {
  /**
   * Run one app's full check (typecheck, lint, format, tests) inside the monorepo.
   * With a moon cache token, tasks already run for the same inputs are served from the shared cache.
   */
  @func()
  async check(source: Directory, app: string, moonCacheToken?: Secret): Promise<string> {
    const base = dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/repo", source, {
        exclude: ["**/node_modules", "**/.data*", "**/.env*", "**/dist", "**/coverage", "dagger/sdk", ".moon/cache"]
      })
      .withWorkdir("/repo")
      .withExec([
        "sh",
        "-c",
        "apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates"
      ])
      .withExec(["git", "config", "--global", "--add", "safe.directory", "/repo"])
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts"])
      .withExec(["bun", "run", "patch"])
      .withExec(["sh", "-c", `cd apps/${app} && if grep -q '"browsers:install"' package.json; then bun run browsers:install; fi`])
    return withMoonCache(base, moonCacheToken)
      .withExec(["bun", "run", "moon", "run", `${app}:check`])
      .stdout()
  }
}
