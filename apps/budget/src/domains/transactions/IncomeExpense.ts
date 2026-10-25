import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"

export type Amount = { readonly month: Month; readonly key: string; readonly amount: Milliunits }

export type GroupShape = {
  readonly id: string
  readonly name: string
  readonly categories: ReadonlyArray<{ readonly id: string; readonly name: string }>
}

export type Row = {
  readonly key: string
  readonly name: string
  readonly months: ReadonlyArray<Milliunits>
  readonly average: Milliunits
  readonly total: Milliunits
}

export type ExpenseGroup = Row & { readonly categories: ReadonlyArray<Row> }

export type IncomeExpense = {
  readonly months: ReadonlyArray<Month>
  readonly income: ReadonlyArray<Row>
  readonly incomeTotal: Row
  readonly groups: ReadonlyArray<ExpenseGroup>
  readonly expenseTotal: Row
  readonly net: Row
  readonly savingsRatio: ReadonlyArray<number | null>
  readonly periodSavingsRatio: number | null
}

const sum = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const rowOf = (key: string, name: string, months: ReadonlyArray<Milliunits>): Row => {
  const total = sum(months)

  return { key, name, months, average: milliunits(months.length === 0 ? 0 : total / months.length), total }
}

const perMonth = (amounts: ReadonlyArray<Amount>, months: ReadonlyArray<Month>, keys: ReadonlyArray<string>) =>
  months.map((month) =>
    sum(amounts.filter((entry) => entry.month === month && keys.includes(entry.key)).map((entry) => entry.amount))
  )

const columnTotals = (name: string, rows: ReadonlyArray<Row>, months: ReadonlyArray<Month>): Row =>
  rowOf(
    name,
    name,
    months.map((_, index) => sum(rows.flatMap((row) => row.months.slice(index, index + 1))))
  )

const flipped = (amounts: ReadonlyArray<Amount>): ReadonlyArray<Amount> =>
  amounts.map((entry) => ({ ...entry, amount: milliunits(0 - entry.amount) }))

export const incomeExpense = (
  months: ReadonlyArray<Month>,
  income: ReadonlyArray<Amount>,
  spending: ReadonlyArray<Amount>,
  groups: ReadonlyArray<GroupShape>,
  sourceName: (key: string) => string
): IncomeExpense => {
  const sources = [...new Set(income.filter((entry) => months.includes(entry.month)).map((entry) => entry.key))]
  const incomeRows = sources
    .map((key) => rowOf(key, sourceName(key), perMonth(income, months, [key])))
    .toSorted((left, right) => right.total - left.total)
  const spent = flipped(spending)
  const expenseGroups = groups
    .map((group) => {
      const categories = group.categories
        .map((category) => rowOf(category.id, category.name, perMonth(spent, months, [category.id])))
        .filter((row) => row.months.some((amount) => amount !== 0))
      const totals = columnTotals(group.name, categories, months)

      return { ...totals, key: group.id, categories }
    })
    .filter((group) => group.categories.length > 0)
  const incomeTotal = columnTotals("Total Income", incomeRows, months)
  const expenseTotal = columnTotals("Total Expenses", expenseGroups, months)
  const net = rowOf(
    "Net Income",
    "Net Income",
    incomeTotal.months.map((earned, index) => milliunits(earned - sum(expenseTotal.months.slice(index, index + 1))))
  )

  return {
    months,
    income: incomeRows,
    incomeTotal,
    groups: expenseGroups,
    expenseTotal,
    net,
    periodSavingsRatio: incomeTotal.total > 0 ? net.total / incomeTotal.total : null,
    savingsRatio: net.months.map((left, index) => {
      const earned = sum(incomeTotal.months.slice(index, index + 1))

      return earned > 0 ? left / earned : null
    })
  }
}
