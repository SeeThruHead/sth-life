import { env } from "node:process"
import { type Config, withCi } from "./Ci.ts"

export type { Config } from "./Ci.ts"
type Test = NonNullable<Config["test"]>
type Coverage = NonNullable<Test["coverage"]>

export type Layout = {
  readonly pureModules: ReadonlyArray<string>
  readonly pureTests: ReadonlyArray<string>
}

const testTimeout = 20_000

export const fullCoverage = (include: ReadonlyArray<string>, exclude: ReadonlyArray<string> = []): Coverage => ({
  enabled: true,
  provider: "istanbul",
  include: [...include],
  exclude: ["**/*.test.ts", "**/*.testing.ts", "**/*.stories.ts", ...exclude],
  reporter: ["text-summary", "json-summary"],
  thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
})

export const domainLayout = (isPure: (path: string) => boolean, cwd = "."): Layout => {
  const pureModules = [...new Bun.Glob("src/domains/*/*.ts").scanSync(cwd)]
    .filter((path) => !path.endsWith(".test.ts"))
    .filter((path) => isPure(path.replace(/^src\//, "")))
    .toSorted()
  return { pureModules, pureTests: pureModules.map((path) => path.replace(/\.ts$/, ".test.ts")) }
}

export const pureSuite = (layout: Layout): Config => ({
  test: {
    testTimeout,
    name: "pure",
    include: ["src/kernel/**/*.test.ts", ...layout.pureTests, "src/client/lib/**/*.test.ts"],
    coverage: {
      ...fullCoverage(["src/kernel/**", ...layout.pureModules, "src/client/lib/**"]),
      reportsDirectory: "coverage/pure"
    }
  }
})

export const logicCovered: ReadonlyArray<string> = [
  "src/client/pages/**/update.ts",
  "src/client/pages/**/model.ts",
  "src/client/app/**/update.ts",
  "src/client/pages/**/props.ts",
  "tools/attribution.ts"
]

export const logicSuite = (covered: ReadonlyArray<string> = logicCovered): Config => ({
  test: {
    testTimeout,
    name: "logic",
    include: [
      "src/client/pages/**/*.test.ts",
      "src/client/app/**/*.test.ts",
      "lint/**/*.test.ts",
      "tools/**/*.test.ts"
    ],
    coverage: { ...fullCoverage(covered), reportsDirectory: "coverage/logic" }
  }
})

export const serverSuite = (layout: Layout, extra: Test = {}): Config => ({
  test: {
    testTimeout,
    name: "server",
    include: [
      "src/framework/**/*.test.ts",
      "src/domains/**/*.test.ts",
      "src/features/**/*.test.ts",
      "src/app/**/*.test.ts",
      "test/**/*.test.ts"
    ],
    exclude: [...layout.pureTests],
    sequence: { concurrent: false },
    coverage: {
      ...fullCoverage(
        ["src/framework/**", "src/domains/**", "src/features/**", "src/app/**"],
        [...layout.pureModules, "src/app/server.ts"]
      ),
      reportsDirectory: "coverage/server"
    },
    ...extra
  }
})

export const componentCoverage: Coverage = {
  ...fullCoverage(["src/client/components/**", "src/client/pages/**/*Page.ts"]),
  reportsDirectory: "coverage/components"
}

export type PackageSuite = {
  readonly name: string
  readonly include?: ReadonlyArray<string>
  readonly covered?: ReadonlyArray<string>
  readonly uncovered?: ReadonlyArray<string>
  readonly sequential?: boolean
}

export const packageSuite = (suite: PackageSuite): Config =>
  withCi({
    test: {
      testTimeout,
      name: suite.name,
      include: [...(suite.include ?? ["src/**/*.test.ts"])],
      ...(suite.sequential ? { sequence: { concurrent: false } } : {}),
      coverage: fullCoverage(suite.covered ?? ["src/**"], suite.uncovered ?? [])
    }
  })

export const select = (suites: Readonly<Record<string, Config>>, chosen = env["VITEST_SUITE"] ?? ""): Config => {
  const suite = suites[chosen]
  if (suite) return withCi(suite)
  throw new Error(`Set VITEST_SUITE to one of: ${Object.keys(suites).join(", ")} (got "${chosen}")`)
}
