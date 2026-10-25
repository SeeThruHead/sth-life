import { describe, expect, it } from "vitest"
import { lines } from "./lineChart.ts"

const size = { width: 100, height: 100 }

describe("line chart", () => {
  it("every line shares one scale that includes zero, drawn straight or as steps", () => {
    expect(
      lines(
        [
          [0, 50, 100],
          [-100, 0, 0]
        ],
        size,
        false
      )
    ).toEqual({
      paths: ["M 0 50 L 50 25 L 100 0", "M 0 100 L 50 50 L 100 50"],
      zero: 50
    })
    expect(lines([[0, 100]], size, true).paths).toEqual(["M 0 100 H 100 V 0"])
  })

  it("a single month sits in the middle, and a flat line of zeros stays on the axis", () => {
    expect(lines([[0]], size, false)).toEqual({ paths: ["M 50 0"], zero: 0 })
    expect(lines([], size, false)).toEqual({ paths: [], zero: 0 })
  })
})
