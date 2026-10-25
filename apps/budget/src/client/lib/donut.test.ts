import { describe, expect, it } from "vitest"
import { slices } from "./donut.ts"

const ring = { size: 100, thickness: 20 }

describe("donut", () => {
  it("each share becomes a ring slice starting at the top and going clockwise", () => {
    const [quarter, rest] = slices([0.25, 0.75], ring)
    expect(quarter).toBe("M 50 0 A 50 50 0 0 1 100 50 L 80 50 A 30 30 0 0 0 50 20 Z")
    expect(rest).toBe("M 100 50 A 50 50 0 1 1 50 0 L 50 20 A 30 30 0 1 0 80 50 Z")
  })

  it("a single slice that is everything is drawn as two halves", () => {
    expect(slices([1], ring)).toEqual([
      "M 50 0 A 50 50 0 0 1 50 100 L 50 80 A 30 30 0 0 0 50 20 Z M 50 100 A 50 50 0 0 1 50 0 L 50 20 A 30 30 0 0 0 50 80 Z"
    ])
    expect(slices([], ring)).toEqual([])
  })
})
