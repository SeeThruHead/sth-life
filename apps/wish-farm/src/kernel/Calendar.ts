import { DateTime } from "effect"
import { Day, addDays } from "@sth-life/kernel/Day.ts"

const yearOf = (day: Day): number => Number(day.slice(0, 4))

const monthOf = (day: Day): number => Number(day.slice(5, 7))

const firstOf = (year: number, month: number): Day => {
  const index = year * 12 + month - 1

  return Day.make(`${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01`)
}

const monthsAfter = (day: Day, count: number): Day => firstOf(yearOf(day), monthOf(day) + count)

export const dayOfMonth = (day: Day): number => Number(day.slice(8, 10))

export const daysInMonth = (day: Day): number => dayOfMonth(addDays(monthsAfter(day, 1), -1))

export const inMonthOn = (day: Day, dayOfTheMonth: number): Day =>
  addDays(monthsAfter(day, 0), Math.min(dayOfTheMonth, daysInMonth(day)) - 1)

export const isWeekend = (day: Day): boolean =>
  [0, 6].includes(DateTime.getPartUtc(DateTime.makeUnsafe(`${day}T00:00:00Z`), "weekDay"))

export const businessDayBefore = (day: Day): Day => {
  const before = addDays(day, -1)

  return isWeekend(before) ? businessDayBefore(before) : before
}

export const monthsFrom = (day: Day, count: number): ReadonlyArray<Day> =>
  Array.from({ length: count }, (_, index) => monthsAfter(day, index))

export const addMonths = (day: Day, months: number): Day => inMonthOn(monthsAfter(day, months), dayOfMonth(day))

export const monthStart = (day: Day): Day => monthsAfter(day, 0)

export const monthsThrough = (from: Day, to: Day): ReadonlyArray<Day> =>
  monthsFrom(monthStart(from), Math.max(0, (yearOf(to) - yearOf(from)) * 12 + monthOf(to) - monthOf(from) + 1))
