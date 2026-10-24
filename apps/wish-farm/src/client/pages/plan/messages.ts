import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import { Day } from "@sth-life/kernel/Day.ts"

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
  Revealed: {}
})
export type Message = typeof Message.Type
