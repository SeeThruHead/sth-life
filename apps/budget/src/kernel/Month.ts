import { Schema } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"

export const Month = Schema.String.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/)).pipe(Schema.brand("Month"))

export type Month = typeof Month.Type

const indexOf = (month: Month): number => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1

const fromIndex = (index: number): Month =>
  Month.make(`${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`)

export const addMonths = (month: Month, count: number): Month => fromIndex(indexOf(month) + count)

export const monthOf = (day: Day): Month => Month.make(day.slice(0, 7))

export const monthsBetween = (from: Month, through: Month): ReadonlyArray<Month> =>
  Array.from({ length: Math.max(indexOf(through) - indexOf(from) + 1, 0) }, (_, offset) => addMonths(from, offset))
