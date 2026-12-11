import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./update.ts"

const focusFirstField = (element: Element): void => {
  const field = element.querySelector("input")

  if (field === null) return
  field.focus()
}

export const FocusFirstField = Mount.define("FocusFirstField", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focusFirstField(element)).pipe(Effect.as(Message.Focused()))
})
