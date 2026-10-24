import type { Day } from "@sth-life/kernel/Day.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { money } from "../../lib/format.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import type { EventTone } from "../../components/plan/Days.ts"
import { daysOf } from "./days.ts"
import type { DayEvent, EventKind, PlanDay } from "./days.ts"
import type { Model as Ui } from "./update.ts"

export type MilestoneKind = "funded" | "payoff" | "stops" | "windfall" | "missed"

export type Milestone = {
  readonly day: Day
  readonly kind: MilestoneKind
  readonly title: string
  readonly detail: string
}

export type Props = {
  readonly look: Look
  readonly today: Day
  readonly started: boolean
  readonly milestones: ReadonlyArray<Milestone>
  readonly waiting: ReadonlyArray<string>
}

const wishMilestones = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Milestone> =>
  plan.wishes.flatMap((wish): ReadonlyArray<Milestone> => {
    const day = forecast.funded.find((funded) => funded.wishId === wish.id)?.day
    if (day === undefined) return []
    const name = wish.name
    if (wish.cost._tag === "Fixed")
      return [{ day, kind: "funded" as const, title: name, detail: money(wish.cost.amount) }]
    const target = wish.cost.expenseId
    const debt = plan.expenses.find((expense) => expense.id === target)

    return [{ day, kind: "payoff", title: name, detail: `${debt?.name ?? "The debt"} payments stop` }]
  })

const endings = (forecast: ForecastView): ReadonlyArray<Milestone> =>
  forecast.ledger.flatMap((entry) =>
    entry.movements.flatMap((movement) =>
      movement._tag === "Ended" && movement.reason === "paidDown"
        ? [{ day: entry.day, kind: "stops" as const, title: `${movement.label} is paid down`, detail: "Payments stop" }]
        : []
    )
  )

const windfalls = (forecast: ForecastView): ReadonlyArray<Milestone> =>
  forecast.ledger.flatMap((entry) =>
    entry.movements.flatMap((movement) =>
      movement._tag === "Income" && movement.once
        ? [{ day: entry.day, kind: "windfall" as const, title: movement.label, detail: money(movement.amount) }]
        : []
    )
  )

const misses = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Milestone> =>
  plan.wishes.flatMap((wish) =>
    forecast.missed.includes(wish.id) && wish.deadline !== undefined
      ? [{ day: wish.deadline, kind: "missed" as const, title: wish.name, detail: "Won't be ready by its deadline" }]
      : []
  )

export const milestones = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Milestone> =>
  [...wishMilestones(plan, forecast), ...endings(forecast), ...windfalls(forecast), ...misses(plan, forecast)].toSorted(
    (a, b) => a.day.localeCompare(b.day)
  )

export const propsFrom = (plan: PlanView, forecast: ForecastView, look: Look): Props => ({
  look,
  today: forecast.today,
  started: [plan.incomes, plan.wishes, plan.expenses].some((list) => list.length > 0) || plan.schedule !== null,
  milestones: milestones(plan, forecast),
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
