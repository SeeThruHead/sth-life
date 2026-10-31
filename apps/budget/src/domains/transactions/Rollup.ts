import { CategoryId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import { addMonths } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"

export type CategoryEntry = {
  readonly categoryId: CategoryId
  readonly assigned: Milliunits
  readonly activity: Milliunits
}

export type MonthEntry = {
  readonly month: Month
  readonly inflows: Milliunits
  readonly categories: ReadonlyArray<CategoryEntry>
}

export type CategoryRollup = CategoryEntry & { readonly carried: Milliunits; readonly available: Milliunits }

export type MonthRollup = {
  readonly month: Month
  readonly inflows: Milliunits
  readonly assigned: Milliunits
  readonly overspent: Milliunits
  readonly readyCarried: Milliunits
  readonly readyToAssign: Milliunits
  readonly categories: ReadonlyArray<CategoryRollup>
}

const total = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((sum, amount) => sum + amount, 0))

const idsOf = (previous: MonthRollup | undefined, entry: MonthEntry): ReadonlyArray<CategoryId> => {
  const before = (previous?.categories ?? []).map((category) => category.categoryId)

  return [...before, ...entry.categories.map((category) => category.categoryId).filter((id) => !before.includes(id))]
}

const entryOf = (entry: MonthEntry, categoryId: CategoryId): CategoryEntry =>
  entry.categories.find((category) => category.categoryId === categoryId) ?? {
    categoryId,
    assigned: milliunits(0),
    activity: milliunits(0)
  }

const carriedOf = (previous: MonthRollup | undefined, categoryId: CategoryId): Milliunits => {
  const before = previous?.categories.find((category) => category.categoryId === categoryId)

  return milliunits(Math.max(before?.available ?? 0, 0))
}

const categoryRollup = (previous: MonthRollup | undefined, entry: CategoryEntry): CategoryRollup => {
  const carried = carriedOf(previous, entry.categoryId)

  return { ...entry, carried, available: milliunits(carried + entry.assigned + entry.activity) }
}

export const nextMonth = (previous: MonthRollup | undefined, entry: MonthEntry): MonthRollup => {
  const categories = idsOf(previous, entry).map((id) => categoryRollup(previous, entryOf(entry, id)))
  const assigned = total(categories.map((category) => category.assigned))
  const readyCarried = previous === undefined ? milliunits(0) : milliunits(previous.readyToAssign - previous.overspent)

  return {
    month: entry.month,
    inflows: entry.inflows,
    assigned,
    overspent: total(categories.map((category) => Math.max(0 - category.available, 0))),
    readyCarried,
    readyToAssign: milliunits(readyCarried + entry.inflows - assigned),
    categories
  }
}

const continued = (start: ReadonlyArray<MonthRollup>, entries: ReadonlyArray<MonthEntry>) =>
  entries.reduce<ReadonlyArray<MonthRollup>>((done, entry) => [...done, nextMonth(done.at(-1), entry)], start)

export const rollup = (entries: ReadonlyArray<MonthEntry>): ReadonlyArray<MonthRollup> => continued([], entries)

export const rollFrom = (
  seed: MonthRollup | undefined,
  entries: ReadonlyArray<MonthEntry>
): ReadonlyArray<MonthRollup> => continued(seed === undefined ? [] : [seed], entries).slice(seed === undefined ? 0 : 1)

export const rollForward = (
  rollups: ReadonlyArray<MonthRollup>,
  entries: ReadonlyArray<MonthEntry>,
  from: Month
): ReadonlyArray<MonthRollup> => {
  const kept = rollups.filter((month) => month.month < from)

  return continued(
    kept,
    entries.filter((entry) => entry.month >= from)
  )
}

export const monthAt = (month: Month, latest: MonthRollup | undefined): MonthRollup | undefined => {
  if (latest === undefined) return undefined
  if (latest.month > month) return undefined
  if (latest.month === month) return latest

  return monthAt(
    month,
    nextMonth(latest, { month: addMonths(latest.month, 1), inflows: milliunits(0), categories: [] })
  )
}

const monthsFrom = (from: Month, to: Month): number =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))

export const carriedTo = (latest: MonthRollup, month: Month): MonthRollup =>
  Array.from({ length: Math.max(monthsFrom(latest.month, month), 0) }, (_, index) =>
    addMonths(latest.month, index + 1)
  ).reduce<MonthRollup>(
    (done, next) => nextMonth(done, { month: next, inflows: milliunits(0), categories: [] }),
    latest
  )
