import { Schema } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { monthOf, monthsBetween } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import type { CategoryEntry, MonthEntry } from "./Rollup.ts"
import { Memo } from "./Transaction.ts"

export const Budgeted = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {})
])
export type Budgeted = typeof Budgeted.Type

export const SplitLine = Schema.Struct({ to: Budgeted, amount: Milliunits, memo: Memo })
export type SplitLine = typeof SplitLine.Type

export const Placement = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {}),
  Schema.TaggedStruct("None", {}),
  Schema.TaggedStruct("Split", { lines: Schema.Array(SplitLine) })
])
export type Placement = typeof Placement.Type

export type Line = { readonly month: Month; readonly categoryId: CategoryId | null; readonly amount: Milliunits }

export type Assigned = { readonly month: Month; readonly categoryId: CategoryId; readonly amount: Milliunits }

const targetOf = (to: Budgeted): CategoryId | null => (to._tag === "Category" ? to.categoryId : null)

export const linesOf = (date: Day, amount: Milliunits, placement: Placement): ReadonlyArray<Line> => {
  const month = monthOf(date)
  switch (placement._tag) {
    case "Category":
      return [{ month, categoryId: placement.categoryId, amount }]
    case "ReadyToAssign":
      return [{ month, categoryId: null, amount }]
    case "None":
      return []
    case "Split":
      return placement.lines.map((line) => ({ month, categoryId: targetOf(line.to), amount: line.amount }))
  }
}

export const negated = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> =>
  lines.map((line) => ({ ...line, amount: milliunits(0 - line.amount) }))

const sumOf = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const categoriesIn = (
  month: Month,
  lines: ReadonlyArray<Line>,
  assigned: ReadonlyArray<Assigned>
): ReadonlyArray<CategoryEntry> => {
  const spent = lines.filter((line) => line.month === month)
  const given = assigned.filter((entry) => entry.month === month)
  const ids = [
    ...new Set([
      ...given.map((entry) => entry.categoryId),
      ...spent.flatMap((line) => (line.categoryId === null ? [] : [line.categoryId]))
    ])
  ]

  return ids.map((categoryId) => ({
    categoryId,
    assigned: sumOf(given.filter((entry) => entry.categoryId === categoryId).map((entry) => entry.amount)),
    activity: sumOf(spent.filter((line) => line.categoryId === categoryId).map((line) => line.amount))
  }))
}

export const monthEntries = (
  lines: ReadonlyArray<Line>,
  assigned: ReadonlyArray<Assigned>,
  from: Month,
  through: Month
): ReadonlyArray<MonthEntry> =>
  monthsBetween(from, through).map((month) => ({
    month,
    inflows: sumOf(lines.filter((line) => line.month === month && line.categoryId === null).map((line) => line.amount)),
    categories: categoriesIn(month, lines, assigned)
  }))
