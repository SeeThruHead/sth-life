import { Effect, Schema, Stream } from "effect"
import * as Mount from "foldkit/mount"
import { HabitId } from "@sth-life/habits-domain/Ids.ts"
import { idle, step } from "../../lib/swipe.ts"
import type { Effect as Gesture, Touch } from "../../lib/swipe.ts"
import { Message } from "./update.ts"

const isSwipeable = (element: Element): boolean => element.getAttribute("data-swipe") === "on"

const isPrimary =
  (element: Element) =>
  (event: PointerEvent): boolean => {
    if (!event.isPrimary) return false

    if (event.button !== 0) return false

    return isSwipeable(element)
  }

const style = (element: Element, name: string, value: string): void => {
  if (!(element instanceof HTMLElement)) return

  return element.style.setProperty(name, value)
}

const capture = (element: Element, pointer: number): void => {
  if (element.hasPointerCapture(pointer)) return

  return element.setPointerCapture(pointer)
}

const settle = (element: Element): void => {
  style(element, "--drag-ease", "transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1)")
  style(element, "--drag", "0px")
  style(element, "--reveal", "0")
}

const apply = (element: Element) => (gesture: Gesture) =>
  Effect.try({
    try: () => {
      if (gesture._tag === "Capture") return capture(element, gesture.pointer)

      if (gesture._tag !== "Follow") return settle(element)
      style(element, "--drag-ease", "none")
      style(element, "--drag", `${gesture.offset}px`)

      return style(element, "--reveal", String(Math.min(1, gesture.reveal)))
    },
    catch: () => "the browser refused a style or pointer capture"
  }).pipe(Effect.ignore)

const touchesOn = (element: Element): Stream.Stream<Touch> =>
  Stream.mergeAll(
    [
      Stream.fromEventListener<PointerEvent>(element, "pointerdown").pipe(
        Stream.filter(isPrimary(element)),
        Stream.map((event): Touch => ({
          _tag: "Down",
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          width: element.getBoundingClientRect().width
        }))
      ),
      Stream.fromEventListener<PointerEvent>(element, "pointermove").pipe(
        Stream.map((event): Touch => ({ _tag: "Move", pointer: event.pointerId, x: event.clientX, y: event.clientY }))
      ),
      Stream.fromEventListener<PointerEvent>(element, "pointerup").pipe(
        Stream.map((event): Touch => ({ _tag: "Up", pointer: event.pointerId }))
      ),
      Stream.fromEventListener<PointerEvent>(element, "pointercancel").pipe(
        Stream.map((event): Touch => ({ _tag: "Up", pointer: event.pointerId }))
      )
    ],
    { concurrency: "unbounded" }
  )

export const SwipeToDefer = Mount.defineStream("SwipeToDefer", {
  args: { id: HabitId },
  messages: [Message.SwipedRow],
  execute: ({ element, id }) =>
    touchesOn(element).pipe(
      Stream.mapAccum(() => idle, step),
      Stream.tap(apply(element)),
      Stream.filter((gesture) => gesture._tag === "Commit"),
      Stream.map(() => Message.SwipedRow({ id }))
    )
})

const gap = 6

const edge = 8

const placeUnder = (menu: Element, anchorId: string): void => {
  const anchor = document.getElementById(anchorId)

  if (anchor === null) return

  if (!(menu instanceof HTMLElement)) return
  const at = anchor.getBoundingClientRect()
  const size = menu.getBoundingClientRect()
  const below = at.bottom + gap
  const top = below + size.height > window.innerHeight - edge ? at.top - gap - size.height : below
  const left = Math.min(Math.max(edge, at.right - size.width), window.innerWidth - size.width - edge)
  menu.style.setProperty("--menu-top", `${Math.max(edge, top)}px`)
  menu.style.setProperty("--menu-left", `${left}px`)
  menu.style.setProperty("--menu-shown", "1")
}

const placer = (menu: Element, anchorId: string) => () => placeUnder(menu, anchorId)

export const PlaceMenu = Mount.define("PlaceMenu", {
  args: { anchorId: Schema.String },
  messages: [Message.PlacedMenu],
  execute: ({ element, anchorId }) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const again = placer(element, anchorId)
        again()
        window.addEventListener("resize", again)
        window.addEventListener("scroll", again, true)

        return again
      }),
      (again) =>
        Effect.sync(() => {
          window.removeEventListener("resize", again)
          window.removeEventListener("scroll", again, true)
        })
    ).pipe(Effect.as(Message.PlacedMenu()))
})
