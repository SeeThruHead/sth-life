import type { Day } from "@sth-life/kernel/Day.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { money } from "../../lib/format.ts"
import type { Look } from "../../theme/themes.ts"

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
      movement._tag === "Income" && movement.label !== "Pay"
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
  started: plan.schedule !== null || plan.wishes.length > 0 || plan.expenses.length > 0,
  milestones: milestones(plan, forecast),
  waiting: forecast.waiting.map((wish) => wish.name)
})
