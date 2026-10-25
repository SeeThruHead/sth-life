import type { Day } from "@sth-life/kernel/Day.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { money } from "../../lib/format.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import type { EventTone } from "../../components/plan/Days.ts"
import { daysOf } from "./days.ts"
import { feedOf } from "./feed.ts"
import type { Entry } from "./feed.ts"
import type { DayEvent, EventKind, PlanDay } from "./days.ts"
import type { Model as Ui } from "./update.ts"

export type Props = {
  readonly look: Look
  readonly today: Day
  readonly started: boolean
  readonly feed: ReadonlyArray<Entry>
  readonly waiting: ReadonlyArray<string>
}

export const propsFrom = (plan: PlanView, forecast: ForecastView, look: Look): Props => ({
  look,
  today: forecast.today,
  started: [plan.incomes, plan.wishes, plan.expenses].some((list) => list.length > 0) || plan.schedule !== null,
  feed: feedOf(plan, forecast),
  waiting: forecast.waiting.map((wish) => wish.name)
})

export type Layout = "compact" | "medium" | "wide"

export const layoutFor = (width: number): Layout => {
  if (width >= 1024) return "wide"

  return width >= 600 ? "medium" : "compact"
}

export type Shown = {
  readonly tone: EventTone
  readonly label: string
  readonly amount: string
  readonly brief: string
}

const tones: { readonly [kind in EventKind]: EventTone } = {
  pay: "in",
  windfall: "in",
  bill: "out",
  save: "save",
  funded: "wish",
  payoff: "celebrate",
  stops: "ends",
  missed: "warning"
}

const signed = (event: DayEvent, amount: number): string => {
  if (event.kind === "pay" || event.kind === "windfall") return `+${money(amount)}`
  if (event.kind === "bill") return `−${money(amount)}`
  if (event.kind === "save") return `→ ${money(amount)}`

  return `${money(amount)} ✓`
}

const amountOf = (event: DayEvent, rounded: boolean): string => {
  if (event.amount === null) return event.kind === "missed" ? "Deadline missed" : "Payments stop"

  return signed(event, rounded ? Math.round(event.amount / 100) * 100 : event.amount)
}

export const shown = (event: DayEvent): Shown => ({
  tone: tones[event.kind],
  label: event.label,
  amount: amountOf(event, false),
  brief: event.amount === null ? "" : amountOf(event, true)
})

export type PageProps = Props & {
  readonly layout: Layout
  readonly ui: Ui
  readonly days: ReadonlyArray<PlanDay>
}

export const pagePropsFrom = (
  plan: PlanView,
  forecast: ForecastView,
  look: Look,
  ui: Ui,
  width: number
): PageProps => ({
  ...propsFrom(plan, forecast, look),
  layout: layoutFor(width),
  ui,
  days: daysOf(plan, forecast)
})
