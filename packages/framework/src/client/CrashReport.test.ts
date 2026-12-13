import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { read } from "./BuildId.ts"
import { crashSpan, messageName, quietWindowMillis, reloads } from "./CrashReport.ts"

const build = read({ stamped: "0123456789abcdef0123456789abcdef01234567", entrySrc: "/assets/index-B3x9_aQ1.js" })

describe("a front-end crash", () => {
  it("is reported as one failed span carrying the build, the error, its stack and what the app was doing", () => {
    const payload = crashSpan("habits-web", {
      build,
      error: { name: "TypeError", message: "x is undefined", stack: "TypeError: x is undefined\n at view" },
      during: "Loaded",
      url: "https://habits.example/today",
      atMillis: 1_793_000_000_123,
      traceId: "0".repeat(32),
      spanId: "1".repeat(16)
    })

    const span = payload.resourceSpans[0]?.scopeSpans[0]?.spans[0]

    expect(payload.resourceSpans[0]?.resource.attributes).toEqual([
      { key: "service.name", value: { stringValue: "habits-web" } },
      { key: "service.version", value: { stringValue: "0123456789abcdef0123456789abcdef01234567" } },
      { key: "app.build.entry", value: { stringValue: "index-B3x9_aQ1.js" } }
    ])
    expect(span).toMatchObject({
      name: "Crash",
      status: { code: 2, message: "x is undefined" },
      startTimeUnixNano: "1793000000123000000"
    })
    expect(span?.attributes).toContainEqual({ key: "crash.message", value: { stringValue: "Loaded" } })
    expect(span?.events[0]?.attributes).toContainEqual({
      key: "exception.stacktrace",
      value: { stringValue: "TypeError: x is undefined\n at view" }
    })
    expect(
      crashSpan("habits-web", {
        build,
        error: { name: "Error", message: "", stack: "" },
        during: null,
        url: "",
        atMillis: 0,
        traceId: "",
        spanId: ""
      }).resourceSpans[0]?.scopeSpans[0]?.spans[0]?.attributes[0]
    ).toEqual({ key: "crash.message", value: { stringValue: "first render" } })
  })

  it("reloads the page once, and not again when it crashed moments before", () => {
    expect(reloads(100_000, Option.none())).toBe(true)
    expect(reloads(100_000, Option.some(100_000 - quietWindowMillis - 1))).toBe(true)
    expect(reloads(100_000, Option.some(95_000))).toBe(false)
  })

  it("names the message being handled when it crashed", () => {
    expect([
      messageName(Option.none()),
      messageName(Option.some({ _tag: "Loaded" })),
      messageName(Option.some("text"))
    ]).toEqual([null, "Loaded", "unknown message"])
  })
})
