import { describe, it, expect } from "vitest"
import { formatDollars, formatDollarsAbs, formatMonth } from "./format"

describe("formatDollars", () => {
  it("formats positive amounts", () => {
    expect(formatDollars(1200)).toBe("$1,200.00")
  })

  it("formats negative amounts with leading minus", () => {
    expect(formatDollars(-50)).toBe("-$50.00")
  })

  it("formats zero", () => {
    expect(formatDollars(0)).toBe("$0.00")
  })

  it("formats decimals", () => {
    expect(formatDollars(99.5)).toBe("$99.50")
  })

  it("formats large amounts with commas", () => {
    expect(formatDollars(1234567.89)).toBe("$1,234,567.89")
  })
})

describe("formatDollarsAbs", () => {
  it("formats positive amounts", () => {
    expect(formatDollarsAbs(85.42)).toBe("$85.42")
  })

  it("strips negative sign", () => {
    expect(formatDollarsAbs(-85.42)).toBe("$85.42")
  })

  it("formats zero", () => {
    expect(formatDollarsAbs(0)).toBe("$0.00")
  })
})

describe("formatMonth", () => {
  it("formats YYYY-MM to long month + year", () => {
    expect(formatMonth("2026-02")).toBe("February 2026")
  })

  it("formats January correctly", () => {
    expect(formatMonth("2025-01")).toBe("January 2025")
  })

  it("formats December correctly", () => {
    expect(formatMonth("2024-12")).toBe("December 2024")
  })
})
