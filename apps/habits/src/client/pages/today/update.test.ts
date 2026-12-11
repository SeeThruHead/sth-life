import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Option } from "effect"
import { TestClock } from "effect/testing"
import { HabitId } from "@sth-life/habits-domain/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, OutMessage, initial, isHolding, isPressing, isToday, openMenu, shown, update } from "./update.ts"
import type { Model } from "./update.ts"

const id = HabitId.make("01900000-0000-7000-8000-0000000000a1")

const bounds = { today: Day.make("2026-10-24"), from: Day.make("2026-10-20") }

const step = (model: Model, message: Message) => update(model, message, bounds)

describe("holding a row", () => {
  it.effect("opens the row's menu only once the press has lasted the full hold time", () =>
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
      assert.isUndefined(step(pressed.model, held).outMessage)
      assert.deepStrictEqual(openMenu(step(pressed.model, held).model), Option.some(id))
    })
  )

  it.effect("an avoided habit ignores a tap, and a hold opens its menu too", () =>
    Effect.gen(function* () {
      const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 0, y: 0, avoid: true }))
      const timer = pressed.commands?.[0]

      if (timer === undefined) return assert.fail("pressing a row should start the hold timer")

      assert.isUndefined(step(pressed.model, Message.ReleasedRow({ id })).outMessage)
      const fiber = yield* Effect.forkChild(timer.effect)
      yield* TestClock.adjust("450 millis")
      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(openMenu(step(pressed.model, held).model), Option.some(id))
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

    assert.deepStrictEqual(openMenu(heldAfter(jittered).model), Option.some(id))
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

    assert.isUndefined(held.outMessage)
    assert.deepStrictEqual(openMenu(lifted), Option.some(id))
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
    assert.deepStrictEqual(after.model, { ...initial, menu: Option.some(id) })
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

  it("a row swiped far enough puts that habit off, and the press that dragged it never logs", () => {
    const pressed = step(initial, Message.PressedRow({ id, at: 1000, x: 200, y: 300, avoid: false })).model
    const moved = step(pressed, Message.MovedRow({ id, x: 100, y: 300 })).model
    const swiped = step(moved, Message.SwipedRow({ id }))
    const released = step(swiped.model, Message.ReleasedRow({ id })).model

    assert.deepStrictEqual(swiped.outMessage, OutMessage.Deferred({ id }))
    assert.isUndefined(step(released, Message.TappedRow({ id, avoid: false })).outMessage)
  })

  it("a page swipe to the left on today stays on today", () => {
    const touched = step(initial, Message.TouchedPage({ x: 200, y: 300 })).model
    const lifted = step(touched, Message.LiftedPage({ x: 100, y: 300 }))

    assert.isUndefined(lifted.outMessage)
    assert.isTrue(isToday(lifted.model, bounds))
  })
})

describe("a row's menu", () => {
  const other = HabitId.make("01900000-0000-7000-8000-0000000000a2")
  const opened = step(initial, Message.PressedMenu({ id })).model
  const ready = step(opened, Message.TouchedMenu()).model

  const chose = (from: Model, action: Parameters<typeof Message.ChoseAction>[0]["action"]) =>
    step(from, Message.ChoseAction({ id, action }))

  it("the ••• button opens it and closes it again, and a right-click or long-press opens it", () => {
    assert.deepStrictEqual(openMenu(opened), Option.some(id))
    assert.deepStrictEqual(openMenu(step(opened, Message.PressedMenu({ id })).model), Option.none())
    assert.deepStrictEqual(openMenu(step(initial, Message.AskedMenu({ id })).model), Option.some(id))
    assert.deepStrictEqual(openMenu(step(opened, Message.AskedMenu({ id })).model), Option.some(id))
  })

  it("the click from the ••• button or a long-press reaches the row without logging or closing the menu", () => {
    const clicked = step(opened, Message.TappedRow({ id, avoid: false }))

    assert.isUndefined(clicked.outMessage)
    assert.deepStrictEqual(openMenu(clicked.model), Option.some(id))
  })

  it("ignores clicks until a press starts inside it, so the click that ends a long-press can't pick anything", () => {
    assert.isUndefined(chose(opened, "PutOff").outMessage)
    assert.deepStrictEqual(openMenu(step(opened, Message.ClosedMenu()).model), Option.some(id))
    assert.deepStrictEqual(openMenu(step(ready, Message.ClosedMenu()).model), Option.none())
  })

  it("each choice closes the menu and asks for its action", () => {
    const outcomes = (
      ["PutOff", "TakeBackPutOff", "MarkDone", "Undo", "RecordSlip", "TakeBackSlip", "OpenHabit"] as const
    ).map((action) => chose(ready, action))

    assert.deepStrictEqual(
      outcomes.map((each) => each.outMessage),
      [
        OutMessage.Deferred({ id }),
        OutMessage.Undeferred({ id }),
        OutMessage.Logged({ id }),
        OutMessage.Undone({ id }),
        OutMessage.Slipped({ id }),
        OutMessage.Slipped({ id }),
        OutMessage.OpenHabit({ id })
      ]
    )
    assert.isTrue(outcomes.every((each) => Option.isNone(openMenu(each.model))))
  })

  it("tapping another row while it's open closes it without logging, and placing it changes nothing", () => {
    const pressedOther = step(ready, Message.PressedRow({ id: other, at: 2000, x: 0, y: 0, avoid: false })).model
    const tapped = step(pressedOther, Message.TappedRow({ id: other, avoid: false }))

    assert.isUndefined(tapped.outMessage)
    assert.deepStrictEqual(openMenu(tapped.model), Option.none())
    assert.strictEqual(step(ready, Message.PlacedMenu()).model, ready)
  })
})
