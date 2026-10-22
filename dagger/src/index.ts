import { dag, Directory, object, func } from "@dagger.io/dagger"

@object()
export class SthLifeCi {
  /** Run one app's full check (typecheck, lint, format, tests) inside the monorepo. */
  @func()
  async check(source: Directory, app: string): Promise<string> {
    return dag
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
      .withExec(["bun", "run", "moon", "run", `${app}:check`])
      .stdout()
  }
}
