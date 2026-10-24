import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import { Day } from "@sth-life/kernel/Day.ts"

export const Pane = Schema.Literals(["first", "second"])
export type Pane = typeof Pane.Type

export const View = Schema.Literals(["overview", "timeline", "calendar"])
export type View = typeof View.Type

export const Model = Schema.Struct({
  view: View,
  selected: Schema.Option(Day),
  locked: Schema.Boolean,
  leading: Schema.Option(Pane)
})
export type Model = typeof Model.Type

export const initial: Model = { view: "timeline", selected: Option.none(), locked: false, leading: Option.none() }

export const Message = defineMessageUnion({
  ChoseView: { view: View },
  SelectedDay: { day: Day },
  ClosedDay: {},
  ToggledLock: {},
  Led: { pane: Pane },
  Scrolled: { pane: Pane },
  Aligned: {}
})
export type Message = typeof Message.Type
