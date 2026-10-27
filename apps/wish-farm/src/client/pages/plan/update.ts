import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { RevealDay } from "./commands.ts"
import { Message, OutMessage } from "./messages.ts"
import { WishId } from "../../../kernel/Ids.ts"
import type { Model, View } from "./messages.ts"

export { Message, Model, OutMessage, View, initial } from "./messages.ts"

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const picked = (model: Model, lineId: string, wishId: string): Return =>
  Option.match(Schema.decodeOption(WishId)(wishId), {
    onNone: () => ({ model }),
    onSome: (id) => ({ model, outMessage: OutMessage.PickPurchase({ lineId, wishId: id }) })
  })

export const update = (model: Model, message: Message): Return =>
  Message.match(message, {
    ChoseView: ({ view }) => ({ model: { ...model, view } }),
    SelectedDay: ({ day }) => ({ model: { ...model, selected: Option.some(day) }, commands: [RevealDay({ day })] }),
    ClosedDay: () => ({ model: { ...model, selected: Option.none() } }),
    ToggledTogether: () => ({ model: { ...model, together: !model.together } }),
    Revealed: () => ({ model }),
    PickedWish: ({ lineId, wishId }) => picked(model, lineId, wishId)
  })

export const shownView = (view: View): View => (view === "calendar" ? "calendar" : "timeline")
