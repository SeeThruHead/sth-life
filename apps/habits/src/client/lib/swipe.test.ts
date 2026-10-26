import { assert, describe, it } from "@effect/vitest"
import { idle, step } from "./swipe.ts"
import type { Effect, Gesture, Touch } from "./swipe.ts"

const down = (x = 300, y = 100, width = 400): Touch => ({ _tag: "Down", pointer: 1, x, y, width })
const move = (x: number, y = 100, pointer = 1): Touch => ({ _tag: "Move", pointer, x, y })
const up = (pointer = 1): Touch => ({ _tag: "Up", pointer })

const run = (touches: ReadonlyArray<Touch>) =>
  touches.reduce<{ readonly gesture: Gesture; readonly effects: ReadonlyArray<Effect> }>(
    (state, touch) => {
      const [gesture, effects] = step(state.gesture, touch)

      return { gesture, effects: [...state.effects, ...effects] }
    },
    { gesture: idle, effects: [] }
  )

const tags = (touches: ReadonlyArray<Touch>) => run(touches).effects.map((effect) => effect._tag)

describe("swipe gesture", () => {
  it("follows the finger left once it has clearly moved sideways, capturing the pointer once", () => {
    const { effects } = run([down(), move(296), move(280), move(250)])

    assert.deepStrictEqual(effects, [
      { _tag: "Capture", pointer: 1 },
      { _tag: "Follow", offset: -20, reveal: 20 / 120 },
      { _tag: "Follow", offset: -50, reveal: 50 / 120 }
    ])
  })

  it("commits once the drag reaches 30% of the row, and ignores the rest of that touch", () => {
    assert.deepStrictEqual(tags([down(), move(280), move(180), move(100), up()]), ["Capture", "Follow", "Commit"])
  })

  it("springs back when let go or cancelled before the threshold", () => {
    assert.deepStrictEqual(tags([down(), move(250), up()]), ["Capture", "Follow", "SpringBack"])
    assert.strictEqual(run([down(), move(250), up()]).gesture._tag, "Idle")
  })

  it("lets a vertical scroll or a drag to the right go, and a tap does nothing", () => {
    assert.deepStrictEqual(tags([down(), move(295, 130), move(200, 140), up()]), [])
    assert.deepStrictEqual(tags([down(), move(330), move(200), up()]), [])
    assert.deepStrictEqual(tags([down(), move(303, 102), up()]), [])
  })

  it("never drags to the right of where it started, and ignores other fingers", () => {
    const { effects } = run([down(), move(280), move(320), move(100, 100, 2), up(2)])

    assert.deepStrictEqual(effects.at(-1), { _tag: "Follow", offset: 0, reveal: 0 })
    assert.deepStrictEqual(tags([move(100), up()]), [])
  })

  it("never divides by a zero-width row", () => {
    assert.deepStrictEqual(tags([down(300, 100, 0), move(280)]), ["Capture", "Commit"])
  })
})
