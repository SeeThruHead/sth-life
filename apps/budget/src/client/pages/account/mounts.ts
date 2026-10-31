import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { keepOnScreen } from "../place.ts"
import { Message } from "./update.ts"

const focusField = (element: Element): void => {
  if (!(element instanceof HTMLInputElement)) return
  element.focus({ preventScroll: true })
}

export const FocusEditor = Mount.define("FocusEditor", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focusField(element)).pipe(Effect.as(Message.Focused()))
})

export const KeepOnScreen = Mount.define("KeepOnScreen", {
  messages: [Message.Placed],
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => keepOnScreen(element)),
      (stop) => Effect.sync(stop)
    ).pipe(Effect.as(Message.Placed()))
})
