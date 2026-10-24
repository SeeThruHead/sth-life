import { Array as Arr, Effect, Option } from "effect"
import * as Command from "foldkit/command"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, Pane } from "./messages.ts"

const edge = 8

const paneElement = (pane: Pane): Option.Option<HTMLElement> =>
  Arr.findFirst(Array.from(document.querySelectorAll(`[data-pane="${pane}"]`)), (node) => node instanceof HTMLElement)

const days = (root: HTMLElement): ReadonlyArray<HTMLElement> =>
  Array.from(root.querySelectorAll("[data-day]")).filter((node) => node instanceof HTMLElement)

const dayOf = (node: HTMLElement): string => String(node.getAttribute("data-day"))

const topDay = (root: HTMLElement): Option.Option<string> =>
  Arr.findFirst(
    days(root),
    (node) => node.getBoundingClientRect().bottom > root.getBoundingClientRect().top + edge
  ).pipe(Option.map(dayOf))

const offsetOf = (root: HTMLElement, day: string): number =>
  Option.match(
    Arr.findFirst(days(root), (node) => dayOf(node) >= day),
    {
      onNone: () => root.scrollHeight,
      onSome: (target) => root.scrollTop + target.getBoundingClientRect().top - root.getBoundingClientRect().top - edge
    }
  )

const scrollToDay = (root: HTMLElement, day: string, behavior: ScrollBehavior): void =>
  root.scrollTo({ top: offsetOf(root, day), behavior })

const other = (pane: Pane): Pane => (pane === "first" ? "second" : "first")

const follow = (from: Pane): void =>
  Option.match(Option.all([paneElement(from), paneElement(other(from))]), {
    onNone: () => undefined,
    onSome: ([leader, follower]) =>
      Option.match(topDay(leader), {
        onNone: () => undefined,
        onSome: (day) => scrollToDay(follower, day, "instant")
      })
  })

const reveal = (day: Day): void =>
  Option.match(paneElement("second"), {
    onNone: () => undefined,
    onSome: (timeline) => scrollToDay(timeline, day, "smooth")
  })

export const FollowScroll = Command.define("FollowScroll", {
  args: { from: Pane },
  messages: [Message.Aligned],
  execute: ({ from }) => Effect.sync(() => follow(from)).pipe(Effect.as(Message.Aligned()))
})

export const RevealDay = Command.define("RevealDay", {
  args: { day: Day },
  messages: [Message.Aligned],
  execute: ({ day }) => Effect.sync(() => reveal(day)).pipe(Effect.as(Message.Aligned()))
})
