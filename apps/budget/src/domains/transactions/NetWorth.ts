import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import type { AccountMonth } from "./Ledger.ts"

export type NetWorthMonth = {
  readonly month: Month
  readonly assets: Milliunits
  readonly debts: Milliunits
  readonly net: Milliunits
  readonly change: Milliunits
  readonly debtRatio: number | null
}

const latestBalances = (balances: ReadonlyArray<AccountMonth>, month: Month): ReadonlyArray<Milliunits> => {
  const accounts = [...new Set(balances.map((row) => row.accountId))]

  return accounts.flatMap((accountId) =>
    balances
      .filter((row) => row.accountId === accountId && row.month <= month)
      .toSorted((left, right) => right.month.localeCompare(left.month))
      .slice(0, 1)
      .map((row) => row.working)
  )
}

const sum = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const standing = (balances: ReadonlyArray<AccountMonth>, month: Month) => {
  const latest = latestBalances(balances, month)
  const assets = sum(latest.filter((amount) => amount > 0))
  const debts = sum(latest.filter((amount) => amount < 0).map((amount) => 0 - amount))

  return { month, assets, debts, net: milliunits(assets - debts), debtRatio: assets > 0 ? debts / assets : null }
}

export const netWorth = (
  balances: ReadonlyArray<AccountMonth>,
  months: ReadonlyArray<Month>
): ReadonlyArray<NetWorthMonth> =>
  months.map((month, index) => {
    const now = standing(balances, month)
    const before = months.slice(Math.max(index - 1, 0), index).map((earlier) => standing(balances, earlier).net)

    return { ...now, change: milliunits(now.net - sum(before)) }
  })
