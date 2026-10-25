import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./update.ts"

const focusField = (element: Element): void => {
  if (!(element instanceof HTMLInputElement)) return
  element.focus()
}

export const FocusEditor = Mount.define("FocusEditor", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focusField(element)).pipe(Effect.as(Message.Focused()))
})
