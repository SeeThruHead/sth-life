import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { IncomeExpense, Row } from "./IncomeExpense.ts"

export type Share = { readonly key: string; readonly name: string; readonly amount: Milliunits; readonly share: number }

export type GroupShare = Share & { readonly categories: ReadonlyArray<Share> }

export type SpendingReport = {
  readonly total: Milliunits
  readonly perMonth: Milliunits
  readonly months: number
  readonly groups: ReadonlyArray<GroupShare>
}

const shareOf = (row: Row, total: number): Share => ({
  key: row.key,
  name: row.name,
  amount: row.total,
  share: row.total / total
})

const spent = <R extends Row>(rows: ReadonlyArray<R>): ReadonlyArray<R> =>
  rows.filter((row) => row.total > 0).toSorted((left, right) => right.total - left.total)

export const averageOver = (amount: number, months: number): Milliunits =>
  milliunits(months === 0 ? 0 : amount / months)

export const spendingReport = (report: IncomeExpense): SpendingReport => {
  const groups = spent(report.groups)
  const total = milliunits(groups.reduce((sum, group) => sum + group.total, 0))

  return {
    total,
    perMonth: averageOver(total, report.months.length),
    months: report.months.length,
    groups: groups.map((group) => ({
      ...shareOf(group, total),
      categories: spent(group.categories).map((row) => shareOf(row, group.total))
    }))
  }
}
