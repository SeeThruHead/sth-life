import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./update.ts"

const focused = (element: Element): void => {
  if (element instanceof HTMLElement) element.focus({ preventScroll: true })
}

export const FocusField = Mount.define("FocusEntryField", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focused(element)).pipe(Effect.as(Message.Focused()))
})
