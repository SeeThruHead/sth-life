import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import { Day } from "@sth-life/kernel/Day.ts"
import { WishId } from "../../../kernel/Ids.ts"

export const View = Schema.Literals(["overview", "timeline", "calendar"])

export type View = typeof View.Type

export const Model = Schema.Struct({ view: View, selected: Schema.Option(Day), together: Schema.Boolean })

export type Model = typeof Model.Type

export const initial: Model = { view: "timeline", selected: Option.none(), together: false }

export const Message = defineMessageUnion({
  ChoseView: { view: View },
  SelectedDay: { day: Day },
  ClosedDay: {},
  ToggledTogether: {},
  Revealed: {},
  PickedWish: { lineId: Schema.String, wishId: Schema.String }
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  PickPurchase: { lineId: Schema.String, wishId: WishId }
})

export type OutMessage = typeof OutMessage.Type
