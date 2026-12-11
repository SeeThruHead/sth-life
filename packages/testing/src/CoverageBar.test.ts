import { mkdtempSync, readFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import {
  annotations,
  ciAnnotations,
  coverageWarnings,
  fullBar,
  shortfalls,
  summariesOf,
  terminal,
  warningLines,
  type Summary
} from "./CoverageBar.ts"

const summary = (lines: number, branches = 100, functions = 100, statements = 100): Summary => ({
  lines: { pct: lines },
  branches: { pct: branches },
  functions: { pct: functions },
  statements: { pct: statements }
})

const coverageMap = (files: Readonly<Record<string, Summary>>) => ({
  files: () => Object.keys(files),
  fileCoverageFor: (file: string) => ({ toSummary: () => ({ toJSON: () => files[file] }) })
})

describe("shortfalls", () => {
  it("names each file under the bar with the metrics it misses, and leaves full files out", () => {
    const found = shortfalls(
      [
        { file: "src/a.ts", summary: summary(100) },
        { file: "src/b.ts", summary: summary(90, 75) }
      ],
      fullBar
    )

    expect(found).toEqual([
      {
        file: "src/b.ts",
        misses: [
          { metric: "lines", pct: 90, bar: 100 },
          { metric: "branches", pct: 75, bar: 100 }
        ]
      }
    ])
  })
})

describe("warningLines and annotations", () => {
  const found = [{ file: "src/b.ts", misses: [{ metric: "lines" as const, pct: 90, bar: 100 }] }]

  it("say nothing when coverage meets the bar", () => {
    expect(warningLines([])).toEqual([])
    expect(annotations([], "pure")).toEqual([])
  })

  it("warn in plain words, without failing", () => {
    expect(warningLines(found)).toEqual([
      "Coverage is below the bar in 1 file(s). This is a warning, not a failure; add tests to bring it back up:",
      "  src/b.ts: lines 90% (bar 100%)"
    ])
  })

  it("annotate the file for the CI run", () => {
    expect(annotations(found, "pure")).toEqual([
      "::warning file=src/b.ts,title=Coverage below the bar (pure)::src/b.ts: lines 90% (bar 100%)"
    ])
  })
})

describe("summariesOf", () => {
  it("reads each file's summary from vitest's coverage map, relative to the root", () => {
    expect(summariesOf(coverageMap({ "/repo/src/a.ts": summary(80) }), "/repo")).toEqual([
      { file: "src/a.ts", summary: summary(80) }
    ])
  })

  it("reads nothing from a map it does not recognise", () => {
    expect(summariesOf(undefined, "/repo")).toEqual([])
    expect(summariesOf({ files: "not a function" }, "/repo")).toEqual([])
    expect(summariesOf({ files: () => ["/repo/x.ts"], fileCoverageFor: () => ({}) }, "/repo")).toEqual([])
  })
})

describe("ciAnnotations", () => {
  it("writes the annotations where the CI report step prints them", () => {
    const folder = mkdtempSync(join(tmpdir(), "coverage-bar-"))
    ciAnnotations(folder, "kernel.test.kernel")(["::warning::x"])

    expect(readFileSync(join(folder, "coverage", "kernel.test.kernel.txt"), "utf8")).toBe("::warning::x\n")
  })

  it("writes nothing outside CI or when nothing is under the bar", () => {
    const folder = mkdtempSync(join(tmpdir(), "coverage-bar-"))
    ciAnnotations(undefined, "kernel")(["::warning::x"])
    ciAnnotations(folder, "kernel")([])

    expect(existsSync(join(folder, "coverage"))).toBe(false)
  })
})

const run = (files: Readonly<Record<string, Summary>>) => {
  const write = vi.fn<(text: string) => void>()
  const annotate = vi.fn<(lines: ReadonlyArray<string>) => void>()
  coverageWarnings(fullBar, "pure", { write, annotate }, "/repo").onCoverage?.(coverageMap(files))

  return { written: write.mock.calls.map(([text]) => text), annotated: annotate.mock.calls.map(([lines]) => lines) }
}

describe("coverageWarnings", () => {
  it("prints the warning and hands the annotations on", () => {
    const { written, annotated } = run({ "/repo/src/a.ts": summary(50) })

    expect(written.join("")).toContain("src/a.ts: lines 50% (bar 100%)")
    expect(annotated).toEqual([
      ["::warning file=src/a.ts,title=Coverage below the bar (pure)::src/a.ts: lines 50% (bar 100%)"]
    ])
  })

  it("prints nothing when every file meets the bar", () => {
    expect(run({ "/repo/src/a.ts": summary(100) }).written).toEqual([])
  })

  it("writes to the terminal by default", () => {
    expect(() => terminal().write("")).not.toThrow()
    expect(terminal().annotate(["x"])).toBeUndefined()
    expect(coverageWarnings(fullBar, "pure").onCoverage?.(undefined)).toBeUndefined()
  })
})
