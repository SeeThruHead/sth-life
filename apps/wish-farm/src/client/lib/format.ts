import { DateTime } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"

const dollars = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 0, maximumFractionDigits: 2 })

const twoPlaces = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const money = (cents: number): string => {
  const sign = cents < 0 ? "-" : ""
  const amount = Math.abs(cents) / 100

  return `${sign}$${Number.isInteger(amount) ? dollars.format(amount) : twoPlaces.format(amount)}`
}

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export const shortDay = (day: Day, today: Day): string => {
  const weekday = weekdays[DateTime.getPartUtc(DateTime.makeUnsafe(`${day}T00:00:00Z`), "weekDay")]
  const month = months[Number(day.slice(5, 7)) - 1]
  const year = day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${day.slice(0, 4)}`

  return `${weekday} ${Number(day.slice(8, 10))} ${month}${year}`
}
