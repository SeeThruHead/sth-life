import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { daysInMonth, monthsFrom } from "../../../kernel/Calendar.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { Movement } from "../../../domains/plan/Timeline.ts"
import type { PlanView } from "../../../features/plan/contract.ts"

export type EventKind = "pay" | "windfall" | "bill" | "save" | "funded" | "payoff" | "stops" | "missed"

export type DayEvent = { readonly kind: EventKind; readonly label: string; readonly amount: number | null }

export type PlanDay = { readonly day: Day; readonly events: ReadonlyArray<DayEvent>; readonly cash: number }

const order: ReadonlyArray<EventKind> = ["pay", "windfall", "bill", "save", "funded", "payoff", "stops", "missed"]

const eventOf = (movement: Movement, payoffs: ReadonlySet<string>): ReadonlyArray<DayEvent> => {
  if (movement._tag === "Income")
    return [{ kind: movement.label === "Pay" ? "pay" : "windfall", label: movement.label, amount: movement.amount }]
  if (movement._tag === "Paid") return [{ kind: "bill", label: movement.label, amount: movement.amount }]
  if (movement._tag === "Saved" && !movement.funded)
    return movement.amount === 0 ? [] : [{ kind: "save", label: movement.label, amount: movement.amount }]
  if (movement._tag === "Saved")
    return [
      { kind: payoffs.has(movement.wishId) ? "payoff" : "funded", label: movement.label, amount: movement.amount }
    ]
  if (movement._tag === "Ended" && movement.reason === "paidDown")
    return [{ kind: "stops", label: movement.label, amount: null }]

  return []
}

const missedOn = (plan: PlanView, forecast: ForecastView): ReadonlyArray<readonly [Day, DayEvent]> =>
  plan.wishes.flatMap((wish) =>
    forecast.missed.includes(wish.id) && wish.deadline !== undefined
      ? [[wish.deadline, { kind: "missed", label: wish.name, amount: null }] as const]
      : []
  )

const sorted = (events: ReadonlyArray<DayEvent>): ReadonlyArray<DayEvent> =>
  events.toSorted((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))

export const daysOf = (plan: PlanView, forecast: ForecastView): ReadonlyArray<PlanDay> => {
  const payoffs = new Set(plan.wishes.filter((wish) => wish.cost._tag === "PaysOff").map((wish) => wish.id))
  const missed = missedOn(plan, forecast)
  const fromLedger = forecast.ledger.map((entry) => ({
    day: entry.day,
    cash: entry.cash,
    events: [
      ...entry.movements.flatMap((movement) => eventOf(movement, payoffs)),
      ...missed.filter(([on]) => on === entry.day).map(([, event]) => event)
    ]
  }))
  const quiet = missed
    .filter(([on]) => !forecast.ledger.some((entry) => entry.day === on))
    .map(([on, event]) => ({
      day: on,
      cash: forecast.ledger.filter((entry) => entry.day < on).at(-1)?.cash ?? 0,
      events: [event]
    }))

  return [...fromLedger, ...quiet]
    .map((entry) => ({ ...entry, events: sorted(entry.events) }))
    .filter((entry) => entry.events.length > 0)
    .toSorted((a, b) => a.day.localeCompare(b.day))
}

export const months = (from: Day, to: Day): ReadonlyArray<Day> =>
  monthsFrom(
    from,
    (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1
  )

export type Cell = { readonly day: Day; readonly inMonth: boolean; readonly events: ReadonlyArray<DayEvent> }

const weekdayOf = (day: Day): number => ((daysBetween(Day.make("2023-01-01"), day) % 7) + 7) % 7

export const monthGrid = (month: Day, days: ReadonlyArray<PlanDay>): ReadonlyArray<ReadonlyArray<Cell>> => {
  const start = addDays(month, -weekdayOf(month))
  const last = addDays(month, daysInMonth(month) - 1)
  const weeks = Math.ceil((daysBetween(start, last) + 1) / 7)

  return Array.from({ length: weeks }, (_week, week) =>
    Array.from({ length: 7 }, (_day, weekday) => {
      const day = addDays(start, week * 7 + weekday)

      return {
        day,
        inMonth: day.slice(0, 7) === month.slice(0, 7),
        events: days.find((entry) => entry.day === day)?.events ?? []
      }
    })
  )
}

const names = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
]

export const monthName = (month: Day): string => `${names[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`

export type MonthGroup = { readonly month: Day; readonly days: ReadonlyArray<PlanDay> }

export const byMonth = (days: ReadonlyArray<PlanDay>): ReadonlyArray<MonthGroup> =>
  days.reduce<ReadonlyArray<MonthGroup>>((groups, entry) => {
    const month = Day.make(`${entry.day.slice(0, 7)}-01`)
    const current = groups.at(-1)

    return current?.month === month
      ? [...groups.slice(0, -1), { month, days: [...current.days, entry] }]
      : [...groups, { month, days: [entry] }]
  }, [])

export type Totals = { readonly in: number; readonly out: number; readonly saved: number }

const counted: { readonly [kind in EventKind]: keyof Totals | null } = {
  pay: "in",
  windfall: "in",
  bill: "out",
  save: "saved",
  funded: "saved",
  payoff: "saved",
  stops: null,
  missed: null
}

export const totalsOf = (days: ReadonlyArray<PlanDay>): Totals =>
  days
    .flatMap((entry) => entry.events)
    .reduce<Totals>(
      (sum, event) => {
        const into = counted[event.kind]

        return into === null || event.amount === null ? sum : { ...sum, [into]: sum[into] + event.amount }
      },
      { in: 0, out: 0, saved: 0 }
    )

export const calendarMonths = (today: Day, days: ReadonlyArray<PlanDay>): ReadonlyArray<Day> =>
  months(today, days.at(-1)?.day ?? today)
