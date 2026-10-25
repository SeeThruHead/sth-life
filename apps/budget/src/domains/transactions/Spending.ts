import type { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import { shareOf } from "../../kernel/Ratio.ts"
import type { Share } from "../../kernel/Ratio.ts"
import type { IncomeExpense, Row } from "./IncomeExpense.ts"

export type Part<K extends string, N extends string> = {
  readonly key: K
  readonly name: N
  readonly amount: Milliunits
  readonly share: Share
}

export type GroupShare<N extends string> = Part<CategoryGroupId, N> & {
  readonly perMonth: Milliunits
  readonly categories: ReadonlyArray<Part<CategoryId, N>>
}

export type SpendingReport<N extends string> = {
  readonly total: Milliunits
  readonly perMonth: Milliunits
  readonly groups: ReadonlyArray<GroupShare<N>>
}

export const averageOver = (amount: number, months: number): Milliunits =>
  milliunits(months === 0 ? 0 : amount / months)

const spent = <R extends Row<string, string>>(rows: ReadonlyArray<R>): ReadonlyArray<R> =>
  rows.filter((row) => row.total > 0).toSorted((left, right) => right.total - left.total)

const sumOf = (rows: ReadonlyArray<Row<string, string>>): number => rows.reduce((total, row) => total + row.total, 0)

const partOf = <K extends string, N extends string>(row: Row<K, N>, whole: number): Part<K, N> => ({
  key: row.key,
  name: row.name,
  amount: row.total,
  share: shareOf(row.total, whole)
})

export const spendingReport = <N extends string>(report: IncomeExpense<N>): SpendingReport<N> => {
  const groups = spent(report.groups)
  const total = milliunits(sumOf(groups))
  const months = report.months.length

  return {
    total,
    perMonth: averageOver(total, months),
    groups: groups.map((group) => {
      const categories = spent(group.categories)

      return {
        ...partOf(group, total),
        perMonth: averageOver(group.total, months),
        categories: categories.map((row) => partOf(row, sumOf(categories)))
      }
    })
  }
}
