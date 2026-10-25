import { Array, Option } from "effect"
import type { AccountId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import type { AccountMonth } from "./Ledger.ts"

export type Line<N extends string> = { readonly name: N; readonly values: ReadonlyArray<Milliunits> }

export type Series<N extends string> = Line<N> & { readonly key: AccountId }

const balanceAt = (balances: ReadonlyArray<AccountMonth>, accountId: AccountId, month: Month): Milliunits =>
  Option.match(
    Array.last(
      balances
        .filter((row) => row.accountId === accountId && row.month <= month)
        .toSorted((left, right) => left.month.localeCompare(right.month))
    ),
    { onNone: () => milliunits(0), onSome: (row) => row.working }
  )

export const balanceSeries = <N extends string>(
  balances: ReadonlyArray<AccountMonth>,
  months: ReadonlyArray<Month>,
  accounts: ReadonlyArray<{ readonly id: AccountId; readonly name: N }>
): ReadonlyArray<Series<N>> =>
  accounts.map((account) => ({
    key: account.id,
    name: account.name,
    values: months.map((month) => balanceAt(balances, account.id, month))
  }))

export const combined = <N extends string>(series: ReadonlyArray<Line<string>>, name: N): Line<N> => ({
  name,
  values: Option.match(Array.head(series), {
    onNone: () => [],
    onSome: (first) =>
      series
        .slice(1)
        .reduce((sums, line) => Array.zipWith(sums, line.values, (one, other) => milliunits(one + other)), first.values)
  })
})

export const trend = (values: ReadonlyArray<number>): ReadonlyArray<number> => {
  const count = values.length
  if (count < 2) return values
  const meanX = (count - 1) / 2
  const meanY = values.reduce((total, value) => total + value, 0) / count
  const spread = values.reduce((total, _, index) => total + (index - meanX) ** 2, 0)
  const slope = values.reduce((total, value, index) => total + (index - meanX) * (value - meanY), 0) / spread

  return values.map((_, index) => Math.round(meanY + slope * (index - meanX)))
}

export const owed = (line: Line<string>): boolean =>
  Option.match(Array.last(line.values), { onNone: () => false, onSome: (latest) => latest < 0 })

export const valueAt = (line: Line<string>, index: number): Milliunits =>
  Option.getOrElse(Array.get(line.values, index), () => milliunits(0))

export const changeAt = (line: Line<string>, index: number): Milliunits =>
  Option.match(Array.get(line.values, index - 1), {
    onNone: () => milliunits(0),
    onSome: (before) => milliunits(valueAt(line, index) - before)
  })
