import { Effect } from "effect"
import * as Mount from "foldkit/mount"
import { keepOnScreen } from "../place.ts"
import { Message } from "./update.ts"

const focus = (element: Element): void => {
  if (!(element instanceof HTMLInputElement)) return
  element.focus({ preventScroll: true })
  element.select()
}

export const FocusInput = Mount.define("FocusInput", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focus(element)).pipe(Effect.as(Message.Focused()))
})

const focusFirst = (element: Element): void => {
  const control = element.querySelector("select, button")

  if (!(control instanceof HTMLElement)) return
  control.focus({ preventScroll: true })
}

export const FocusFirstControl = Mount.define("FocusFirstControl", {
  messages: [Message.Focused],
  execute: ({ element }) => Effect.sync(() => focusFirst(element)).pipe(Effect.as(Message.Focused()))
})

export const KeepOnScreen = Mount.define("KeepOnScreen", {
  messages: [Message.Placed],
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => keepOnScreen(element)),
      (stop) => Effect.sync(stop)
    ).pipe(Effect.as(Message.Placed()))
})
