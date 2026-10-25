import { describe, expect, it } from "vitest"
import { placementOf, shiftFor } from "./placement.ts"

const room = { width: 400, height: 800 }

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height
})

describe("shiftFor", () => {
  it("leaves a panel that fits where it is", () => {
    expect(shiftFor("below", box(20, 100, 200, 100), box(20, 70, 80, 24), room)).toEqual({ dx: 0, dy: 0 })
  })

  it("opens a panel above its anchor when there is no room below", () => {
    expect(shiftFor("below", box(20, 730, 200, 100), box(20, 700, 80, 24), room)).toEqual({ dx: 0, dy: -136 })
  })

  it("keeps a tall panel inside the window when it fits neither below nor above", () => {
    expect(shiftFor("below", box(20, 100, 200, 760), box(20, 70, 80, 24), room)).toEqual({ dx: 0, dy: -68 })
  })

  it("moves a panel left when it runs past the right edge", () => {
    expect(shiftFor("below", box(300, 100, 200, 100), box(300, 70, 80, 24), room)).toEqual({ dx: -108, dy: 0 })
  })

  it("moves a panel right when it starts past the left edge", () => {
    expect(shiftFor("below", box(-132, 100, 280, 100), box(10, 70, 80, 24), room)).toEqual({ dx: 140, dy: 0 })
  })

  it("lines a panel wider than the window up with the left edge", () => {
    expect(shiftFor("below", box(20, 100, 500, 100), box(20, 70, 80, 24), room)).toEqual({ dx: -12, dy: 0 })
  })

  it("opens a menu above the cursor near the bottom of the window", () => {
    expect(shiftFor("cursor", box(100, 728, 200, 279), box(100, 728, 0, 0), room)).toEqual({ dx: 0, dy: -285 })
  })

  it("opens a submenu on the left of its menu when the right is full", () => {
    expect(shiftFor("beside", box(804, 100, 200, 150), box(600, 100, 200, 279), { width: 1000, height: 800 })).toEqual({
      dx: -410,
      dy: 0
    })
  })

  it("keeps a submenu inside the window when neither side has room", () => {
    expect(shiftFor("beside", box(304, 700, 200, 150), box(20, 100, 280, 279), room)).toEqual({ dx: -112, dy: -58 })
  })
})

describe("placementOf", () => {
  it("reads the three placements and nothing else", () => {
    expect(["below", "cursor", "beside", "other", undefined].map(placementOf)).toEqual([
      "below",
      "cursor",
      "beside",
      undefined,
      undefined
    ])
  })
})
