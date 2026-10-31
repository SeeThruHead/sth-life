import { describe, expect, it } from "vitest"
import { ranked, scoreOf } from "./Palette.ts"

const entry = (title: string) => ({ id: title, title, group: "Go to", keys: "" })

const entries = [
  entry("Go to the budget"),
  entry("Go to net worth"),
  entry("New transaction"),
  entry("Account: Wealthsimple Chequing"),
  entry("Go to income vs expense")
]

describe("command palette ranking", () => {
  it("an empty search lists everything in its own order", () => {
    expect(ranked(entries, "  ").map((found) => found.title)).toEqual(entries.map((found) => found.title))
  })

  it("letters must appear in order, and word starts and runs of letters rank first", () => {
    expect(ranked(entries, "net worth").map((found) => found.title)).toEqual(["Go to net worth"])
    expect(ranked(entries, "new t")[0]?.title).toBe("New transaction")
    expect(ranked(entries, "cheq").map((found) => found.title)).toEqual(["Account: Wealthsimple Chequing"])
    expect(ranked(entries, "zzz")).toEqual([])
  })

  it("a closer match scores higher than a scattered one", () => {
    expect(scoreOf("net worth", "net")).toBeGreaterThan(scoreOf("new transaction", "net") ?? 0)
    expect(scoreOf("budget", "x")).toBeNull()
  })
})
