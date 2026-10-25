import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import type { AccountMonth } from "./Ledger.ts"

export type Series = { readonly key: string; readonly name: string; readonly values: ReadonlyArray<Milliunits> }

const balanceAt = (balances: ReadonlyArray<AccountMonth>, accountId: string, month: Month): Milliunits =>
  balances
    .filter((row) => row.accountId === accountId && row.month <= month)
    .toSorted((left, right) => right.month.localeCompare(left.month))
    .slice(0, 1)
    .reduce((_, row) => row.working, milliunits(0))

export const balanceSeries = (
  balances: ReadonlyArray<AccountMonth>,
  months: ReadonlyArray<Month>,
  accounts: ReadonlyArray<{ readonly id: string; readonly name: string }>
): ReadonlyArray<Series> =>
  accounts.map((account) => ({
    key: account.id,
    name: account.name,
    values: months.map((month) => balanceAt(balances, account.id, month))
  }))

export const combined = (series: ReadonlyArray<Series>, name: string): Series => ({
  key: "combined",
  name,
  values: (series[0]?.values ?? []).map((_, index) =>
    milliunits(
      series.reduce(
        (total, line) => total + line.values.slice(index, index + 1).reduce((sum, value) => sum + value, 0),
        0
      )
    )
  )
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
