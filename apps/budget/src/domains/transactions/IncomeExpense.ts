import { Array } from "effect"
import type { CategoryGroupId, CategoryId, PayeeId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import { monthOf } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { startingPayee } from "./Transaction.ts"
import { ratioOf } from "../../kernel/Ratio.ts"
import type { Ratio } from "../../kernel/Ratio.ts"

export type Amount<K extends string> = { readonly month: Month; readonly key: K; readonly amount: Milliunits }

export type GroupShape<N extends string> = {
  readonly id: CategoryGroupId
  readonly name: N
  readonly categories: ReadonlyArray<{ readonly id: CategoryId; readonly name: N }>
}

export type Totals = {
  readonly months: ReadonlyArray<Milliunits>
  readonly average: Milliunits
  readonly total: Milliunits
}

export type Row<K extends string, N extends string> = Totals & { readonly key: K; readonly name: N }

export type ExpenseGroup<N extends string> = Row<CategoryGroupId, N> & {
  readonly categories: ReadonlyArray<Row<CategoryId, N>>
}

export type IncomeExpense<N extends string, P extends string = PayeeId> = {
  readonly months: ReadonlyArray<Month>
  readonly income: ReadonlyArray<Row<P, N>>
  readonly incomeTotal: Totals
  readonly groups: ReadonlyArray<ExpenseGroup<N>>
  readonly expenseTotal: Totals
  readonly net: Totals
  readonly savingsRatio: ReadonlyArray<Ratio | null>
  readonly periodSavingsRatio: Ratio | null
}

const sum = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const totalsOf = (months: ReadonlyArray<Milliunits>): Totals => {
  const total = sum(months)

  return { months, average: milliunits(months.length === 0 ? 0 : total / months.length), total }
}

const perMonth = <K extends string>(amounts: ReadonlyArray<Amount<K>>, months: ReadonlyArray<Month>, key: K) =>
  months.map((month) =>
    sum(amounts.filter((entry) => entry.month === month && entry.key === key).map((entry) => entry.amount))
  )

const added = (left: ReadonlyArray<Milliunits>, right: ReadonlyArray<Milliunits>): ReadonlyArray<Milliunits> =>
  Array.zipWith(left, right, (one, other) => milliunits(one + other))

const columnTotals = (rows: ReadonlyArray<Totals>, months: ReadonlyArray<Month>): Totals =>
  totalsOf(
    rows.reduce<ReadonlyArray<Milliunits>>(
      (sums, row) => added(sums, row.months),
      months.map(() => milliunits(0))
    )
  )

const flipped = <K extends string>(amounts: ReadonlyArray<Amount<K>>): ReadonlyArray<Amount<K>> =>
  amounts.map((entry) => ({ ...entry, amount: milliunits(0 - entry.amount) }))

export const incomeExpense = <N extends string, P extends string = PayeeId>(
  months: ReadonlyArray<Month>,
  income: ReadonlyArray<Amount<P>>,
  spending: ReadonlyArray<Amount<CategoryId>>,
  groups: ReadonlyArray<GroupShape<N>>,
  sourceName: (key: P) => N
): IncomeExpense<N, P> => {
  const sources = [...new Set(income.filter((entry) => months.includes(entry.month)).map((entry) => entry.key))]

  const incomeRows = sources
    .map((key) => ({ ...totalsOf(perMonth(income, months, key)), key, name: sourceName(key) }))
    .toSorted((left, right) => right.total - left.total)

  const spent = flipped(spending)

  const expenseGroups = groups
    .map((group) => {
      const categories = group.categories
        .map((category) => ({
          ...totalsOf(perMonth(spent, months, category.id)),
          key: category.id,
          name: category.name
        }))
        .filter((row) => row.months.some((amount) => amount !== 0))

      return { ...columnTotals(categories, months), key: group.id, name: group.name, categories }
    })
    .filter((group) => group.categories.length > 0)

  const incomeTotal = columnTotals(incomeRows, months)
  const expenseTotal = columnTotals(expenseGroups, months)

  const net = totalsOf(
    Array.zipWith(incomeTotal.months, expenseTotal.months, (earned, paid) => milliunits(earned - paid))
  )

  return {
    months,
    income: incomeRows,
    incomeTotal,
    groups: expenseGroups,
    expenseTotal,
    net,
    savingsRatio: Array.zipWith(net.months, incomeTotal.months, (left, earned) =>
      earned > 0 ? ratioOf(left, earned) : null
    ),
    periodSavingsRatio: incomeTotal.total > 0 ? ratioOf(net.total, incomeTotal.total) : null
  }
}

export type Earned = {
  readonly date: Day
  readonly payee: string
  readonly assignment: { readonly _tag: string }
  readonly amount: Milliunits
}

const isIncome = (entry: Earned): boolean => {
  if (entry.assignment._tag !== "ReadyToAssign") return false

  if (entry.payee === startingPayee) return false

  return entry.amount > 0
}

export const incomeOf = (entries: ReadonlyArray<Earned>): ReadonlyArray<Amount<string>> =>
  entries.filter(isIncome).map((entry) => ({ month: monthOf(entry.date), key: entry.payee, amount: entry.amount }))
