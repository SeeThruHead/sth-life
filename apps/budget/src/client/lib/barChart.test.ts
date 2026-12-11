import { describe, expect, it } from "vitest"
import { chart } from "./barChart.ts"

const size = { width: 200, height: 100 }

describe("bar chart", () => {
  it("side by side, assets and debts both rise from the axis and the net line can dip below it", () => {
    const shape = chart(
      [
        { assets: 100, debts: 50, net: 50 },
        { assets: 50, debts: 100, net: -50 }
      ],
      size,
      false
    )

    expect(shape.zero).toBeCloseTo(66.67)
    expect(shape.assets[0]).toEqual({ x: 13, width: 35, y: 0, height: 66.67 })
    expect(shape.debts[1]).toEqual({ x: 152, width: 35, y: 0, height: 66.67 })
    expect(shape.line).toEqual([
      { x: 50, y: 33.33 },
      { x: 150, y: 100 }
    ])
  })

  it("flipped, debts hang below the axis under their assets", () => {
    const shape = chart([{ assets: 100, debts: 100, net: 0 }], size, true)
    expect(shape.zero).toBe(50)
    expect(shape.assets[0]).toEqual({ x: 40, width: 120, y: 0, height: 50 })
    expect(shape.debts[0]).toEqual({ x: 40, width: 120, y: 50, height: 50 })
  })

  it("nothing to show still gives a flat chart", () => {
    expect(chart([], size, false)).toEqual({ assets: [], debts: [], line: [], zero: 0 })
    expect(chart([{ assets: 0, debts: 0, net: 0 }], size, false).assets[0]).toEqual({
      x: 26,
      width: 70,
      y: 0,
      height: 0
    })
  })
})
