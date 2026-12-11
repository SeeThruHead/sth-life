import type { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { money, shortDay } from "../../lib/format.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import type { EventTone } from "../../components/plan/Days.ts"
import { daysOf } from "./days.ts"
import { feedOf } from "./feed.ts"
import type { Entry } from "./feed.ts"
import type { DayEvent, EventKind, PlanDay } from "./days.ts"
import type { Model as Ui } from "./update.ts"

type Wish = PlanView["wishes"][number]

type Bought = NonNullable<Wish["bought"]>

export type BoughtEarly = { readonly name: string; readonly detail: string }

export type Unmatched = { readonly lineId: string; readonly memo: string; readonly detail: string }

export type WishChoice = { readonly value: string; readonly label: string }

export type Waiting = { readonly name: string; readonly left: number }

export type Props = {
  readonly look: Look
  readonly today: Day
  readonly started: boolean
  readonly feed: ReadonlyArray<Entry>
  readonly projected: boolean
  readonly waiting: ReadonlyArray<Waiting>
  readonly boughtEarly: ReadonlyArray<BoughtEarly>
  readonly unmatched: ReadonlyArray<Unmatched>
  readonly wishChoices: ReadonlyArray<WishChoice>
}

const unlinkedNote = (plan: PlanView, bought: Bought): string =>
  plan.expenses.some((expense) => expense.categoryId === bought.categoryId)
    ? ""
    : `. Link the expense you spend from ${bought.categoryName} to it in Setup, so Wish Farm can see it being put back`

const boughtDetail = (plan: PlanView, wish: Wish, bought: Bought): string => {
  const when = `Bought ${shortDay(bought.on, plan.today)}`

  if (bought.own) return `${when} from its own savings`
  const left = Math.max(0, bought.amount - (wish.saved?.amount ?? 0))

  return `${when} from ${bought.categoryName}, ${money(left)} left to put back${unlinkedNote(plan, bought)}`
}

const boughtEarlyOf = (plan: PlanView): ReadonlyArray<BoughtEarly> =>
  plan.wishes.flatMap((wish) =>
    wish.bought === undefined ? [] : [{ name: wish.name, detail: boughtDetail(plan, wish, wish.bought) }]
  )

export const propsFrom = (plan: PlanView, forecast: ForecastView, look: Look): Props => ({
  look,
  today: forecast.today,
  started: [plan.incomes, plan.wishes, plan.expenses].some((list) => list.length > 0) || plan.schedule !== null,
  feed: feedOf(plan, forecast),
  projected: forecast.projected,
  waiting: forecast.waiting.map((wish) => ({ name: wish.name, left: wish.left })),
  boughtEarly: boughtEarlyOf(plan),
  unmatched: plan.unmatched.map((each) => ({
    lineId: each.lineId,
    memo: each.memo,
    detail: `${shortDay(each.day, plan.today)}, ${money(each.amount)}`
  })),
  wishChoices: plan.wishes
    .filter((wish) => wish.cost._tag === "Fixed")
    .map((wish) => ({ value: wish.id, label: wish.name }))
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
  save: "save",
  funded: "wish",
  stops: "ends",
  missed: "warning"
}

const signed = (event: DayEvent, amount: number): string => {
  if (event.kind === "pay" || event.kind === "windfall") return `+${money(amount)}`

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
  readonly rewards: Overview | null
}

export const pagePropsFrom = (
  plan: PlanView,
  forecast: ForecastView,
  look: Look,
  ui: Ui,
  width: number,
  rewards: Overview | null = null
): PageProps => {
  const props = propsFrom(plan, forecast, look)

  return { ...props, layout: layoutFor(width), ui, days: daysOf(props.feed), rewards }
}
