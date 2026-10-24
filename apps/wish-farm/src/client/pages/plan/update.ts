import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import { Day } from "@sth-life/kernel/Day.ts"
import { addMonths } from "../../../kernel/Calendar.ts"

export const View = Schema.Literals(["overview", "timeline", "calendar"])
export type View = typeof View.Type

export const Model = Schema.Struct({ view: View, month: Schema.Option(Day), selected: Schema.Option(Day) })
export type Model = typeof Model.Type

export const initial: Model = { view: "timeline", month: Option.none(), selected: Option.none() }

export const Message = defineMessageUnion({
  ChoseView: { view: View },
  MovedMonth: { from: Day, by: Schema.Int },
  SelectedDay: { day: Day }
})
export type Message = typeof Message.Type

const firstOf = (day: Day): Day => Day.make(`${day.slice(0, 7)}-01`)

export const shownMonth = (model: Model, today: Day): Day => Option.getOrElse(model.month, () => firstOf(today))

export const update = (model: Model, message: Message): { readonly model: Model } =>
  Message.match(message, {
    ChoseView: ({ view }) => ({ model: { ...model, view } }),
    MovedMonth: ({ from, by }) => ({
      model: { ...model, month: Option.some(addMonths(firstOf(from), by)), selected: Option.none() }
    }),
    SelectedDay: ({ day }) => ({ model: { ...model, selected: Option.some(day), month: Option.some(firstOf(day)) } })
  })
