import { Option } from "effect"
import type { Update } from "foldkit"
import { RevealDay } from "./commands.ts"
import { Message } from "./messages.ts"
import type { Model, View } from "./messages.ts"

export { Message, Model, View, initial } from "./messages.ts"

export type Return = Update.Return<Model, Message>

export const update = (model: Model, message: Message): Return =>
  Message.match(message, {
    ChoseView: ({ view }) => ({ model: { ...model, view } }),
    SelectedDay: ({ day }) => ({ model: { ...model, selected: Option.some(day) }, commands: [RevealDay({ day })] }),
    ClosedDay: () => ({ model: { ...model, selected: Option.none() } }),
    ToggledTogether: () => ({ model: { ...model, together: !model.together } }),
    Revealed: () => ({ model })
  })

export const shownView = (view: View, wide: boolean): View => (wide && view === "overview" ? "timeline" : view)
