import { Array as Arr, Effect, Option } from "effect"
import * as Command from "foldkit/command"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message } from "./messages.ts"

const reveal = (day: Day): void =>
  Option.match(
    Arr.findFirst(
      Array.from(document.querySelectorAll('[data-pane="second"] [data-day]')),
      (node) => String(node.getAttribute("data-day")) >= day
    ),
    {
      onNone: () => undefined,
      onSome: (target) => target.scrollIntoView({ block: "start", behavior: "smooth" })
    }
  )

export const RevealDay = Command.define("RevealDay", {
  args: { day: Day },
  messages: [Message.Revealed],
  execute: ({ day }) => Effect.sync(() => reveal(day)).pipe(Effect.as(Message.Revealed()))
})
