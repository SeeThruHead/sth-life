import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./messages.ts"

export const FocusOverlay = Mount.define("FocusOverlay", {
  messages: [Message.Focused],
  execute: ({ element }) =>
    Effect.sync(() => (element instanceof HTMLElement ? element.focus() : undefined)).pipe(Effect.as(Message.Focused()))
})
