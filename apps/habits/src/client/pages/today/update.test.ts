import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Option } from "effect"
import { TestClock } from "effect/testing"
import { HabitId } from "../../../kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import {
  Message,
  OutMessage,
  dragOffset,
  initial,
  isArmed,
  isHolding,
  isPressing,
  isToday,
  shown,
  update
} from "./update.ts"
import type { Model } from "./update.ts"

const id = HabitId.make("01900000-0000-7000-8000-0000000000a1")

const bounds = { today: Day.make("2026-10-24"), from: Day.make("2026-10-20") }

const step = (model: Model, message: Message) => update(model, message, bounds)

describe("holding a row", () => {
  it.effect("asks to undo only once the press has lasted the full hold time", () =>
    Effect.gen(function* () {
      const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: false }))
      const timer = pressed.commands?.[0]
      if (timer === undefined) return assert.fail("pressing a row should start the hold timer")

      const fiber = yield* Effect.forkChild(timer.effect)
      yield* TestClock.adjust("449 millis")
      assert.isUndefined(fiber.pollUnsafe())

      yield* TestClock.adjust("1 millis")
      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(held, Message.HeldRow({ id, startedAt: 1000 }))
      assert.deepStrictEqual(step(pressed.model, held).outMessage?._tag, "Undone")
    })
  )

  it.effect("an avoided habit ignores a tap, and a hold records or takes back the day's slip", () =>
    Effect.gen(function* () {
      const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: true }))
      const timer = pressed.commands?.[0]
      if (timer === undefined) return assert.fail("pressing a row should start the hold timer")

      assert.isUndefined(step(pressed.model, Message.ReleasedRow({ id })).outMessage)
      const fiber = yield* Effect.forkChild(timer.effect)
      yield* TestClock.adjust("450 millis")
      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(step(pressed.model, held).outMessage, OutMessage.Slipped({ id }))
      assert.deepStrictEqual(
        step(initial, Message.KeyedRow({ id, key: "Enter", avoid: true })).outMessage,
        OutMessage.Slipped({ id })
      )
      assert.deepStrictEqual(
        step(initial, Message.KeyedRow({ id, key: "Enter", avoid: false })).outMessage,
        OutMessage.Logged({ id })
      )
    })
  )
})

describe("scrolling from a row", () => {
  const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 100, y: 400, avoid: true })).model
  const heldAfter = (model: typeof pressed) => step(model, Message.HeldRow({ id, startedAt: 1000 }))

  it("a finger that moves past a few pixels is a scroll, so the hold never fires and the tap logs nothing", () => {
    const moved = step(pressed, Message.MovedRow({ id, x: 102, y: 388 })).model

    assert.isUndefined(heldAfter(moved).outMessage)
    assert.isUndefined(step(moved, Message.TappedRow({ id, avoid: false })).outMessage)
    assert.isFalse(isHolding(moved, id))
  })

  it("a finger that stays within a few pixels still holds", () => {
    const jittered = step(pressed, Message.MovedRow({ id, x: 103, y: 404 })).model

    assert.deepStrictEqual(heldAfter(jittered).outMessage, OutMessage.Slipped({ id }))
  })

  it("the page scrolling cancels the press, even when the row hears nothing else", () => {
    const scrolled = step(pressed, Message.ScrolledPage()).model

    assert.isTrue(isPressing(pressed))
    assert.isFalse(isPressing(scrolled))

    assert.isUndefined(heldAfter(scrolled).outMessage)
    assert.isUndefined(step(scrolled, Message.TappedRow({ id, avoid: false })).outMessage)
    assert.deepStrictEqual(step(initial, Message.ScrolledPage()).model, initial)
  })
})

describe("letting go after a hold", () => {
  it("on an iPhone the finger 'leaves' the row after a long press, and the click that follows still logs nothing", () => {
    const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: false })).model
    const held = step(pressed, Message.HeldRow({ id, startedAt: 1000 }))
    const left = step(held.model, Message.LeftRow({ id })).model
    const lifted = step(left, Message.ReleasedRow({ id })).model

    assert.deepStrictEqual(held.outMessage, OutMessage.Undone({ id }))
    assert.isUndefined(step(lifted, Message.TappedRow({ id, avoid: false })).outMessage)
  })

  it("leaving the row before the hold time cancels the press, so neither the hold nor a click fires", () => {
    const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: false })).model
    const left = step(pressed, Message.LeftRow({ id })).model

    assert.isUndefined(step(left, Message.HeldRow({ id, startedAt: 1000 })).outMessage)
    assert.isUndefined(step(left, Message.TappedRow({ id, avoid: false })).outMessage)
    assert.isFalse(isPressing(left))
  })
})

describe("tapping a row", () => {
  it("only the browser's tap logs, so lifting a finger after a scroll or a drag logs nothing", () => {
    const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: false })).model
    const lifted = step(pressed, Message.ReleasedRow({ id }))

    assert.isUndefined(lifted.outMessage)
    assert.deepStrictEqual(
      step(lifted.model, Message.TappedRow({ id, avoid: false })).outMessage,
      OutMessage.Logged({ id })
    )
    assert.isUndefined(step(step(pressed, Message.LeftRow({ id })).model, Message.ReleasedRow({ id })).outMessage)
  })

  it("the tap that ends a hold, and any tap on an avoided habit, log nothing", () => {
    const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: false })).model
    const held = step(pressed, Message.HeldRow({ id, startedAt: 1000 })).model
    const lifted = step(held, Message.ReleasedRow({ id })).model
    const after = step(lifted, Message.TappedRow({ id, avoid: false }))

    assert.isUndefined(after.outMessage)
    assert.deepStrictEqual(after.model, initial)
    assert.isUndefined(step(initial, Message.TappedRow({ id, avoid: true })).outMessage)
  })
})

const dayAfter = (model: Model, message: Message) => shown(step(model, message).model, bounds)

describe("going back to an earlier day", () => {
  it("steps back a day at a time as far as the history goes, forward no further than today, and jumps back to today", () => {
    const back = step(initial, Message.PressedEarlier()).model
    assert.strictEqual(shown(back, bounds), "2026-10-23")
    assert.isFalse(isToday(back, bounds))
    assert.strictEqual(dayAfter(back, Message.PressedLater()), "2026-10-24")
    assert.isTrue(isToday(step(back, Message.PressedLater()).model, bounds))
    assert.strictEqual(dayAfter(initial, Message.PressedLater()), "2026-10-24")
    assert.isTrue(isToday(step(back, Message.PressedToday()).model, bounds))

    const oldest = { ...initial, day: Option.some(Day.make("2026-10-20")) }
    assert.strictEqual(dayAfter(oldest, Message.PressedEarlier()), "2026-10-20")
    assert.strictEqual(shown({ ...initial, day: Option.some(Day.make("2026-01-01")) }, bounds), "2026-10-20")
    assert.strictEqual(shown({ ...initial, day: Option.some(Day.make("2027-01-01")) }, bounds), "2026-10-24")
  })

  it("a swipe right shows the day before and a swipe left the day after; short, mostly vertical or unstarted swipes do nothing", () => {
    const swiped = (from: Model, x: number, y: number) =>
      dayAfter(step(from, Message.TouchedPage({ x: 200, y: 300 })).model, Message.LiftedPage({ x, y }))
    const yesterday = { ...initial, day: Option.some(Day.make("2026-10-23")) }

    assert.strictEqual(swiped(initial, 300, 310), "2026-10-23")
    assert.strictEqual(swiped(yesterday, 100, 290), "2026-10-24")
    assert.strictEqual(swiped(initial, 240, 300), "2026-10-24")
    assert.strictEqual(swiped(initial, 300, 100), "2026-10-24")
    assert.strictEqual(dayAfter(initial, Message.LiftedPage({ x: 900, y: 300 })), "2026-10-24")
    assert.isTrue(
      Option.isNone(
        step(step(initial, Message.TouchedPage({ x: 1, y: 1 })).model, Message.LiftedPage({ x: 1, y: 1 })).model.swipe
      )
    )
  })

  it("a swipe left that starts on a row today puts that habit off, and the press ends without logging", () => {
    const swipedRow = (from: Model, x: number) => {
      const pressed = step(from, Message.PressedRow({ id, at: 1000, x: 200, y: 300, avoid: false })).model
      const touched = step(pressed, Message.TouchedPage({ x: 200, y: 300 })).model
      const moved = step(touched, Message.MovedRow({ id, x, y: 300 })).model
      const released = step(moved, Message.ReleasedRow({ id })).model
      const lifted = step(released, Message.LiftedPage({ x, y: 300 }))

      return { lifted, tapped: step(lifted.model, Message.TappedRow({ id, avoid: false })) }
    }
    const yesterday = { ...initial, day: Option.some(Day.make("2026-10-23")) }

    assert.deepStrictEqual(swipedRow(initial, 100).lifted.outMessage, OutMessage.Deferred({ id }))
    assert.isUndefined(swipedRow(initial, 100).tapped.outMessage)
    assert.isUndefined(swipedRow(initial, 300).lifted.outMessage)
    assert.isUndefined(swipedRow(yesterday, 100).lifted.outMessage)
    assert.strictEqual(shown(swipedRow(yesterday, 100).lifted.model, bounds), "2026-10-24")
  })
})

const pressedAt = (avoid = false) => step(initial, Message.PressedRow({ id, at: 1000, x: 200, y: 300, avoid })).model

const draggedTo = (from: Model, x: number, y: number) => step(from, Message.MovedRow({ id, x, y })).model

describe("dragging a row", () => {
  it("follows the finger to the left once it moves sideways, and arms past the threshold", () => {
    assert.strictEqual(dragOffset(initial, id), 0)
    assert.deepStrictEqual(draggedTo(initial, 100, 300), initial)
    assert.strictEqual(dragOffset(draggedTo(draggedTo(pressedAt(), 160, 300), 110, 300), id), -90)
    assert.strictEqual(dragOffset(draggedTo(pressedAt(), 195, 300), id), 0)
    assert.strictEqual(dragOffset(draggedTo(pressedAt(), 160, 300), id), -40)
    assert.isFalse(isArmed(dragOffset(draggedTo(pressedAt(), 160, 300), id)))
    assert.isTrue(isArmed(dragOffset(draggedTo(pressedAt(), 120, 305), id)))
  })

  it("stays put for a scroll, a drag to the right, or an avoided habit", () => {
    assert.strictEqual(dragOffset(draggedTo(pressedAt(), 180, 360), id), 0)
    assert.strictEqual(dragOffset(draggedTo(pressedAt(), 260, 300), id), 0)
    assert.strictEqual(dragOffset(draggedTo(pressedAt(true), 120, 300), id), 0)
  })

  it("springs back when the finger lifts", () => {
    const touched = step(pressedAt(), Message.TouchedPage({ x: 200, y: 300 })).model
    const lifted = step(draggedTo(touched, 170, 300), Message.LiftedPage({ x: 170, y: 300 })).model

    assert.strictEqual(dragOffset(lifted, id), 0)
  })
})
