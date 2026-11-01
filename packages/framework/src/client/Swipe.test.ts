import { assert, describe, it } from "@effect/vitest"
import { swipeOf } from "./Swipe.ts"

describe("a swipe", () => {
  it("to the left steps forward and to the right steps back; short or mostly vertical ones do nothing", () => {
    const start = { x: 200, y: 300 }

    assert.deepStrictEqual(
      [
        swipeOf(start, { x: 100, y: 310 }),
        swipeOf(start, { x: 300, y: 290 }),
        swipeOf(start, { x: 150, y: 300 }),
        swipeOf(start, { x: 100, y: 360 })
      ],
      [1, -1, 0, 0]
    )
  })
})
