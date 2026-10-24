import { Option } from "effect"
import type { Update } from "foldkit"
import { FollowScroll, RevealDay } from "./commands.ts"
import { Message } from "./messages.ts"
import type { Model, Pane, View } from "./messages.ts"

export { Message, Model, Pane, View, initial } from "./messages.ts"

export type Return = Update.Return<Model, Message>

const leads = (model: Model, pane: Pane): boolean => Option.contains(model.leading, pane)

const scrolled = (model: Model, pane: Pane): Return =>
  model.locked && leads(model, pane) ? { model, commands: [FollowScroll({ from: pane })] } : { model }

const locking = (model: Model): Return => {
  const next = { ...model, locked: !model.locked }
  if (!next.locked) return { model: next }

  return { model: next, commands: [FollowScroll({ from: Option.getOrElse(model.leading, () => "first" as const) })] }
}

export const update = (model: Model, message: Message): Return =>
  Message.match(message, {
    ChoseView: ({ view }) => ({ model: { ...model, view } }),
    SelectedDay: ({ day }) => ({ model: { ...model, selected: Option.some(day) }, commands: [RevealDay({ day })] }),
    ClosedDay: () => ({ model: { ...model, selected: Option.none() } }),
    ToggledLock: () => locking(model),
    Led: ({ pane }) => (leads(model, pane) ? { model } : { model: { ...model, leading: Option.some(pane) } }),
    Scrolled: ({ pane }) => scrolled(model, pane),
    Aligned: () => ({ model })
  })

export const shownView = (view: View, wide: boolean): View => (wide && view === "overview" ? "timeline" : view)
