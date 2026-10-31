import { DateTime } from "effect"
import type { Month } from "../../kernel/Month.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { Status } from "../../domains/transactions/Funding.ts"

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })

export const money = (milliunits: number): string => {
  const text = currency.format(Math.abs(milliunits) / 1000)

  return milliunits < 0 ? `-${text}` : text
}

export const unsignedMoney = (milliunits: number): string => currency.format(Math.abs(milliunits) / 1000)

const months = [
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

const monthName = (index: number): string => months.slice(index, index + 1).join("")

export const monthTitle = (month: Month): string => `${monthName(Number(month.slice(5, 7)) - 1)} ${month.slice(0, 4)}`

export const shortDate = (day: Day): string =>
  `${monthName(Number(day.slice(5, 7)) - 1).slice(0, 3)} ${Number(day.slice(8, 10))}`

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

const weekdayOf = (day: Day): string =>
  weekdays
    .slice(DateTime.getPartUtc(DateTime.makeUnsafe(`${day}T00:00:00Z`), "weekDay"))
    .slice(0, 1)
    .join("")

export const longDate = (day: Day): string =>
  `${weekdayOf(day)}, ${monthName(Number(day.slice(5, 7)) - 1)} ${Number(day.slice(8, 10))}, ${day.slice(0, 4)}`

export const slashDate = (day: Day): string => `${day.slice(5, 7)}/${day.slice(8, 10)}/${day.slice(0, 4)}`

export const statusText = (status: Status): string => {
  switch (status._tag) {
    case "Overspent":
      return `Overspent ${money(status.spent)} of ${money(status.assigned)}`
    case "MoreNeeded":
      return `${money(status.needed)} more needed${status.by === null ? "" : ` by ${shortDate(status.by)}`}`
    case "FullySpent":
      return "Fully Spent"
    case "Spent":
      return `Spent ${money(status.spent)} of ${money(status.target)}`
    case "Funded":
      return "Funded"
    case "Quiet":
      return ""
  }
}

const formatted = (millis: number, timeZone: string, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(millis)

export const momentText = (iso: string, timeZone: string): string => {
  const millis = DateTime.toEpochMillis(DateTime.makeUnsafe(iso))

  return `${formatted(millis, timeZone, { month: "short", day: "numeric" })}, ${formatted(millis, timeZone, { hour: "numeric", minute: "2-digit" })}`
}
