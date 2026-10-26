import { Duration, Effect, Option, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import { defineMessageUnion } from "foldkit/message"
import { Day, addDays, isAfter } from "@sth-life/kernel/Day.ts"
import { HabitId } from "../../../kernel/Ids.ts"

export const holdMillis = 450

const Outcome = Schema.Literals(["pending", "held", "cancelled"])

const Press = Schema.Struct({
  id: HabitId,
  startedAt: Schema.Finite,
  x: Schema.Finite,
  y: Schema.Finite,
  avoid: Schema.Boolean,
  outcome: Outcome,
  dx: Schema.Finite,
  dy: Schema.Finite
})
type Press = typeof Press.Type

const Point = Schema.Struct({ x: Schema.Finite, y: Schema.Finite })
type Point = typeof Point.Type

export const Model = Schema.Struct({
  press: Schema.Option(Press),
  day: Schema.Option(Day),
  swipe: Schema.Option(Point)
})
export type Model = typeof Model.Type

export type Bounds = { readonly today: Day; readonly from: Day }

export const scrollSlopPixels = 10

export const swipePixels = 60

export const initial: Model = { press: Option.none(), day: Option.none(), swipe: Option.none() }

export const Message = defineMessageUnion({
  PressedRow: { id: HabitId, at: Schema.Finite, x: Schema.Finite, y: Schema.Finite, avoid: Schema.Boolean },
  MovedRow: { id: HabitId, x: Schema.Finite, y: Schema.Finite },
  ScrolledPage: {},
  HeldRow: { id: HabitId, startedAt: Schema.Finite },
  ReleasedRow: { id: HabitId },
  TappedRow: { id: HabitId, avoid: Schema.Boolean },
  LeftRow: { id: HabitId },
  KeyedRow: { id: HabitId, key: Schema.String, avoid: Schema.Boolean },
  PressedAddHabit: {},
  TouchedPage: { x: Schema.Finite, y: Schema.Finite },
  LiftedPage: { x: Schema.Finite, y: Schema.Finite },
  PressedEarlier: {},
  PressedLater: {},
  PressedToday: {}
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Logged: { id: HabitId },
  Undone: { id: HabitId },
  Slipped: { id: HabitId },
  Deferred: { id: HabitId },
  AddHabit: {}
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const WaitForHold = Command.define("WaitForHold", {
  args: { id: HabitId, startedAt: Schema.Finite },
  messages: [Message.HeldRow],
  execute: ({ id, startedAt }) =>
    Effect.sleep(Duration.millis(holdMillis)).pipe(Effect.as(Message.HeldRow({ id, startedAt })))
})

const pressing = (model: Model, id: HabitId) => Option.filter(model.press, (press) => press.id === id)

const released = (model: Model): Model => ({ ...model, press: Option.none() })

const settled = (model: Model, press: Press, outcome: Press["outcome"]): Model => ({
  ...model,
  press: Option.some({ ...press, outcome })
})

export const shown = (model: Model, bounds: Bounds): Day => {
  const day = Option.getOrElse(model.day, () => bounds.today)
  if (isAfter(bounds.from, day)) return bounds.from
  if (isAfter(day, bounds.today)) return bounds.today

  return day
}

export const isToday = (model: Model, bounds: Bounds): boolean => shown(model, bounds) === bounds.today

const movedTo = (model: Model, bounds: Bounds, by: number): Model => {
  const day = addDays(shown(model, bounds), by)
  if (isAfter(bounds.from, day)) return model
  if (isAfter(day, bounds.today)) return model

  return { ...model, day: day === bounds.today ? Option.none() : Option.some(day) }
}

const swipeOf = (start: Point, x: number, y: number): number => {
  const across = x - start.x
  if (Math.abs(across) < swipePixels) return 0
  if (Math.abs(across) < 2 * Math.abs(y - start.y)) return 0

  return across > 0 ? -1 : 1
}

const deferring = (model: Model, bounds: Bounds, by: number): Option.Option<Press> => {
  if (by !== 1) return Option.none()
  if (!isToday(model, bounds)) return Option.none()

  return Option.filter(model.press, (press) => !press.avoid)
}

const swiped = (model: Model, bounds: Bounds, by: number): Return =>
  Option.match(deferring(model, bounds, by), {
    onNone: () => ({ model: movedTo(model, bounds, by) }),
    onSome: (press) => ({ model, outMessage: OutMessage.Deferred({ id: press.id }) })
  })

const lifted = (model: Model, bounds: Bounds, x: number, y: number): Return => {
  const ended = {
    ...model,
    swipe: Option.none(),
    press: Option.map(model.press, (press) => ({ ...press, dx: 0, dy: 0 }))
  }

  return Option.match(model.swipe, {
    onNone: () => ({ model: ended }),
    onSome: (start) => swiped(ended, bounds, swipeOf(start, x, y))
  })
}

const isPending = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => press.outcome === "pending")

const isLiveHold = (model: Model, id: HabitId, startedAt: number): boolean =>
  Option.exists(pressing(model, id), (press) => press.startedAt === startedAt && press.outcome === "pending")

const holdOutcome = (avoid: boolean, id: HabitId): OutMessage =>
  avoid ? OutMessage.Slipped({ id }) : OutMessage.Undone({ id })

const held = (model: Model, id: HabitId, startedAt: number): Return =>
  Option.match(
    Option.filter(model.press, () => isLiveHold(model, id, startedAt)),
    {
      onNone: () => ({ model }),
      onSome: (press) => ({ model: settled(model, press, "held"), outMessage: holdOutcome(press.avoid, id) })
    }
  )

const isScroll = (press: Press, x: number, y: number): boolean =>
  Math.hypot(x - press.x, y - press.y) > scrollSlopPixels

const dragged = (press: Press, x: number, y: number): Press => {
  const followed = { ...press, dx: x - press.x, dy: y - press.y }
  if (press.outcome !== "pending") return followed

  return isScroll(press, x, y) ? { ...followed, outcome: "cancelled" } : followed
}

const moved = (model: Model, id: HabitId, x: number, y: number): Model =>
  Option.match(pressing(model, id), {
    onNone: () => model,
    onSome: (press) => ({ ...model, press: Option.some(dragged(press, x, y)) })
  })

const sideways = (press: Press): number => {
  if (press.avoid) return 0
  if (Math.abs(press.dx) < scrollSlopPixels) return 0
  if (Math.abs(press.dx) < 2 * Math.abs(press.dy)) return 0

  return Math.min(0, press.dx)
}

export const dragOffset = (model: Model, id: HabitId): number =>
  Option.match(pressing(model, id), { onNone: () => 0, onSome: sideways })

export const isArmed = (offset: number): boolean => offset <= -swipePixels

const scrolled = (model: Model): Model =>
  Option.match(
    Option.filter(model.press, (press) => press.outcome === "pending"),
    { onNone: () => model, onSome: (press) => settled(model, press, "cancelled") }
  )

const left = (model: Model, id: HabitId): Model =>
  Option.match(
    Option.filter(pressing(model, id), (press) => press.outcome === "pending"),
    { onNone: () => model, onSome: (press) => settled(model, press, "cancelled") }
  )

const wasSettled = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => press.outcome !== "pending")

const release = (model: Model, id: HabitId): Return => ({ model: wasSettled(model, id) ? model : released(model) })

const tapped = (model: Model, id: HabitId, avoid: boolean): Return => {
  if (wasSettled(model, id)) return { model: released(model) }
  if (avoid) return { model: released(model) }

  return { model: released(model), outMessage: OutMessage.Logged({ id }) }
}

const keyed = (model: Model, id: HabitId, key: string, avoid: boolean): Return => {
  if (key === "Enter" || key === " ")
    return { model, outMessage: avoid ? OutMessage.Slipped({ id }) : OutMessage.Logged({ id }) }
  if (key === "Backspace" || key === "Delete") return { model, outMessage: OutMessage.Undone({ id }) }

  return { model }
}

export const update = (model: Model, message: Message, bounds: Bounds): Return =>
  Message.match<Return>(message, {
    PressedRow: ({ id, at, x, y, avoid }) => ({
      model: { ...model, press: Option.some({ id, startedAt: at, x, y, avoid, outcome: "pending", dx: 0, dy: 0 }) },
      commands: [WaitForHold({ id, startedAt: at })]
    }),
    HeldRow: ({ id, startedAt }) => held(model, id, startedAt),
    MovedRow: ({ id, x, y }) => ({ model: moved(model, id, x, y) }),
    ScrolledPage: () => ({ model: scrolled(model) }),
    ReleasedRow: ({ id }) => release(model, id),
    TappedRow: ({ id, avoid }) => tapped(model, id, avoid),
    LeftRow: ({ id }) => ({ model: left(model, id) }),
    KeyedRow: ({ id, key, avoid }) => keyed(model, id, key, avoid),
    PressedAddHabit: () => ({ model, outMessage: OutMessage.AddHabit() }),
    TouchedPage: ({ x, y }) => ({ model: { ...model, swipe: Option.some({ x, y }) } }),
    LiftedPage: ({ x, y }) => lifted(model, bounds, x, y),
    PressedEarlier: () => ({ model: movedTo(model, bounds, -1) }),
    PressedLater: () => ({ model: movedTo(model, bounds, 1) }),
    PressedToday: () => ({ model: { ...model, day: Option.none() } })
  })

export const isHolding = isPending

export const isPressing = (model: Model): boolean => Option.exists(model.press, (press) => press.outcome === "pending")
