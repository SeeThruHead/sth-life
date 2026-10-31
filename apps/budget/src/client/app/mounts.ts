import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { Message } from "./messages.ts"

export const FocusPalette = Mount.define("FocusPalette", {
  messages: [Message.Focused],
  execute: ({ element }) =>
    Effect.sync(() => (element instanceof HTMLInputElement ? element.focus() : undefined)).pipe(
      Effect.as(Message.Focused())
    )
})
