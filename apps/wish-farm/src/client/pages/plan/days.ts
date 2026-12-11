import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { daysInMonth, monthsFrom } from "../../../kernel/Calendar.ts"
import type { Entry, Share } from "./feed.ts"

export type EventKind = "pay" | "windfall" | "save" | "funded" | "stops" | "missed"

export type DayEvent = { readonly kind: EventKind; readonly label: string; readonly amount: number | null }

export type PlanDay = { readonly day: Day; readonly events: ReadonlyArray<DayEvent> }

const shareEvent = (share: Share): DayEvent => ({
  kind: share.full ? "funded" : "save",
  label: share.label,
  amount: share.amount
})

const eventsOf = (entry: Entry): ReadonlyArray<DayEvent> => {
  if (entry._tag === "Payday")
    return [
      ...entry.earned.map((earning): DayEvent => ({
        kind: earning.once ? "windfall" : "pay",
        label: earning.label,
        amount: earning.amount
      })),
      ...entry.shares.map(shareEvent)
    ]

  if (entry._tag === "Saved") return entry.shares.map(shareEvent)

  if (entry._tag === "Ends") return [{ kind: "stops", label: entry.label, amount: null }]

  return [{ kind: "missed", label: entry.label, amount: null }]
}

export const daysOf = (entries: ReadonlyArray<Entry>): ReadonlyArray<PlanDay> =>
  entries.reduce<ReadonlyArray<PlanDay>>((days, entry) => {
    const current = days.at(-1)

    return current?.day === entry.day
      ? [...days.slice(0, -1), { day: entry.day, events: [...current.events, ...eventsOf(entry)] }]
      : [...days, { day: entry.day, events: eventsOf(entry) }]
  }, [])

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

export type Totals = { readonly in: number; readonly out: number; readonly saved: number }

const totalOf = (entry: Entry): Totals => ({
  in: entry._tag === "Payday" ? entry.earned.reduce((sum, earning) => sum + earning.amount, 0) : 0,
  out: entry._tag === "Payday" ? (entry.expenses ?? 0) : 0,
  saved: "shares" in entry ? entry.shares.reduce((sum, share) => sum + share.amount, 0) : 0
})

export const totalsOf = (entries: ReadonlyArray<Entry>): Totals =>
  entries.map(totalOf).reduce(
    (sum, each) => ({
      in: sum.in + each.in,
      out: sum.out + each.out,
      saved: sum.saved + each.saved
    }),
    { in: 0, out: 0, saved: 0 }
  )

export const calendarMonths = (today: Day, days: ReadonlyArray<PlanDay>): ReadonlyArray<Day> =>
  months(today, days.at(-1)?.day ?? today)
