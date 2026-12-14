import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import {
  componentCoverage,
  domainLayout,
  fullCoverage,
  logicSuite,
  packageSuite,
  pureSuite,
  select,
  serverSuite,
  withCoverageBar
} from "./Suites.ts"

const layout = domainLayout((path) => !path.endsWith("Repo.ts"), "fixtures/app")

describe("domainLayout", () => {
  it("lists the pure domain modules and their tests, leaving out tests and server-only files", () => {
    expect(layout).toEqual({
      pureModules: ["src/domains/plan/Money.ts", "src/domains/plan/Plan.ts"],
      pureTests: ["src/domains/plan/Money.test.ts", "src/domains/plan/Plan.test.ts"]
    })
  })

  it("reads the domains under the folder it runs in", () => {
    expect(domainLayout(() => true)).toEqual({ pureModules: [], pureTests: [] })
  })
})

describe("suites", () => {
  it("runs the pure domain tests and covers the pure modules", () => {
    expect(pureSuite(layout).test?.include).toContain("src/domains/plan/Plan.test.ts")
    expect(pureSuite(layout).test?.coverage).toMatchObject({
      include: ["src/kernel/**", "src/domains/plan/Money.ts", "src/domains/plan/Plan.ts", "src/client/lib/**"],
      reportsDirectory: "coverage/pure"
    })
  })

  it("leaves the pure tests and modules out of the server suite", () => {
    const server = serverSuite(layout).test
    expect(server?.exclude).toEqual(["src/domains/plan/Money.test.ts", "src/domains/plan/Plan.test.ts"])
    expect(server?.coverage).toMatchObject({
      exclude: expect.arrayContaining(["src/domains/plan/Plan.ts", "src/app/server.ts"])
    })
  })

  it("takes extra server settings", () => {
    expect(serverSuite(layout, { passWithNoTests: true }).test?.passWithNoTests).toBe(true)
  })

  it("covers the usual client logic unless told otherwise", () => {
    expect(logicSuite().test?.coverage).toMatchObject({ include: expect.arrayContaining(["tools/attribution.ts"]) })
    expect(logicSuite(["src/client/app/**/update.ts"]).test?.coverage).toMatchObject({
      include: ["src/client/app/**/update.ts"]
    })
  })

  it("covers components and page views", () => {
    expect(componentCoverage).toMatchObject({ enabled: true, reportsDirectory: "coverage/components" })
  })

  it("measures coverage only when asked to, so a plain test run stays fast", () => {
    expect(fullCoverage(["src/**"], [], {}).enabled).toBe(false)
    expect(fullCoverage(["src/**"], [], { VITEST_COVERAGE: "on" }).enabled).toBe(true)
  })

  it("never fails a run on coverage: the bar is a warning, not a threshold", () => {
    expect(fullCoverage(["src/**"])).not.toHaveProperty("thresholds")
  })
})

const quiet = { CI_GOVERNOR: "off" }

describe("packageSuite", () => {
  it("runs a package's tests in src and covers src by default", async () => {
    expect((await packageSuite({ name: "kernel" }, quiet)).test).toMatchObject({
      name: "kernel",
      include: ["src/**/*.test.ts"],
      coverage: { include: ["src/**"] }
    })
    expect((await packageSuite({ name: "kernel" }, quiet)).test?.sequence).toBeUndefined()
  })

  it("reads the process environment unless given one", async () => {
    vi.stubEnv("CI_GOVERNOR", "off")
    expect((await packageSuite({ name: "kernel" })).test?.maxWorkers).toBeUndefined()
    vi.unstubAllEnvs()
  })

  it("takes its own tests, coverage and one-at-a-time running", async () => {
    expect(
      (
        await packageSuite(
          {
            name: "lint",
            include: ["*.test.ts"],
            covered: ["layout.ts"],
            uncovered: ["x.ts"],
            sequential: true
          },
          quiet
        )
      ).test
    ).toMatchObject({
      include: ["*.test.ts"],
      coverage: { include: ["layout.ts"], exclude: expect.arrayContaining(["x.ts"]) },
      sequence: { concurrent: false }
    })
  })
})

describe("select", () => {
  const suites = { pure: pureSuite(layout), logic: logicSuite() }

  it("picks the suite named by VITEST_SUITE", async () => {
    expect((await select(suites, "logic", quiet)).test?.name).toBe("logic")
  })

  it("says which suites there are when none is chosen", () => {
    expect(() => select(suites, "")).toThrow('Set VITEST_SUITE to one of: pure, logic (got "")')
  })

  it("reads VITEST_SUITE from the environment", () => {
    expect(() => select(suites)).toThrow("Set VITEST_SUITE")
  })
})

describe("withCoverageBar", () => {
  it("adds the coverage warning after the default reporter", () => {
    const reporters = withCoverageBar({ test: { name: "pure" } }, {}).test?.reporters

    expect(Array.isArray(reporters) ? reporters.slice(0, 1) : reporters).toEqual(["default"])
    expect(Array.isArray(reporters) ? reporters.length : 0).toBe(2)
  })

  it("reads the process environment by default", () => {
    const reporters = withCoverageBar({ test: { name: "pure" } }).test?.reporters

    expect(Array.isArray(reporters) ? reporters.length : 0).toBe(2)
  })

  it("keeps the reporters a suite already has, one or many", () => {
    const one = withCoverageBar({ test: { name: "pure", reporters: "dot" } }, {}).test?.reporters
    const many = withCoverageBar({ test: { name: "pure", reporters: ["dot", "json"] } }, {}).test?.reporters

    expect(Array.isArray(one) ? one.slice(0, 1) : one).toEqual(["dot"])
    expect(Array.isArray(many) ? many.slice(0, 2) : many).toEqual(["dot", "json"])
  })

  it("in CI, files the warnings under the moon project, task and suite for the report step", () => {
    const folder = mkdtempSync(join(tmpdir(), "coverage-bar-"))
    const quietTerminal = vi.spyOn(process.stdout, "write").mockReturnValue(true)

    const reporters = withCoverageBar(
      { test: { name: "pure" } },
      { CI_REPORTS: folder, MOON_PROJECT_ID: "habits", MOON_TASK_ID: "test-pure" }
    ).test?.reporters

    const reporter = Array.isArray(reporters) ? reporters[1] : undefined
    const onCoverage = typeof reporter === "object" && !Array.isArray(reporter) ? reporter.onCoverage : undefined
    onCoverage?.({
      files: () => [join(process.cwd(), "src/x.ts")],
      fileCoverageFor: () => ({
        toSummary: () => ({
          toJSON: () => ({
            lines: { pct: 1 },
            branches: { pct: 100 },
            functions: { pct: 100 },
            statements: { pct: 100 }
          })
        })
      })
    })

    quietTerminal.mockRestore()

    expect(readFileSync(join(folder, "coverage", "habits.test-pure.pure.txt"), "utf8")).toContain("src/x.ts: lines 1%")
  })

  it("is part of every package and selected suite", async () => {
    const reporters = (await packageSuite({ name: "kernel" }, quiet)).test?.reporters
    const selected = (await select({ pure: pureSuite(layout) }, "pure", quiet)).test?.reporters

    expect(Array.isArray(reporters) ? reporters.length : 0).toBe(2)
    expect(Array.isArray(selected) ? selected.length : 0).toBe(2)
  })

  it("follows the CI reporter of the environment it is given, not the one it runs in", async () => {
    const ci = { ...quiet, CI: "true", CI_REPORTS: mkdtempSync(join(tmpdir(), "ci-reports-")) }
    const reporters = (await packageSuite({ name: "kernel" }, ci)).test?.reporters
    const selected = (await select({ pure: pureSuite(layout) }, "pure", ci)).test?.reporters

    expect(Array.isArray(reporters) ? reporters.length : 0).toBe(3)
    expect(Array.isArray(selected) ? selected.length : 0).toBe(3)
  })
})
