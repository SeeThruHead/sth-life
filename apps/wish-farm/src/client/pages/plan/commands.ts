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

const travel = (node: HTMLElement): number => Math.max(1, node.scrollHeight - node.clientHeight)

const follow = (from: Pane): void =>
  Option.match(Option.all([paneElement(from), paneElement(other(from))]), {
    onNone: () => undefined,
    onSome: ([leader, follower]) =>
      follower.scrollTo({ top: (leader.scrollTop / travel(leader)) * travel(follower), behavior: "instant" })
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
