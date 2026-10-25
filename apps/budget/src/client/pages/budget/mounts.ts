import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./update.ts"

const focus = (element: Element): void => {
  if (!(element instanceof HTMLInputElement)) return
  element.focus()
  element.select()
}

export const FocusInput = Mount.define("FocusInput", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focus(element)).pipe(Effect.as(Message.Focused()))
})
