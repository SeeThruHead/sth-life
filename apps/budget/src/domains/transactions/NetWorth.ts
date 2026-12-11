import { Array, Option } from "effect"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import { ratioOf } from "../../kernel/Ratio.ts"
import type { Ratio } from "../../kernel/Ratio.ts"
import type { AccountMonth } from "./Ledger.ts"

export type NetWorthMonth = {
  readonly month: Month
  readonly assets: Milliunits
  readonly debts: Milliunits
  readonly net: Milliunits
  readonly change: Milliunits
  readonly debtRatio: Ratio | null
}

const latestBalances = (balances: ReadonlyArray<AccountMonth>, month: Month): ReadonlyArray<Milliunits> =>
  [...new Set(balances.map((row) => row.accountId))].flatMap((accountId) =>
    Option.toArray(
      Array.last(
        balances
          .filter((row) => row.accountId === accountId && row.month <= month)
          .toSorted((left, right) => left.month.localeCompare(right.month))
      )
    ).map((row) => row.working)
  )

const sum = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const standing = (balances: ReadonlyArray<AccountMonth>, month: Month) => {
  const latest = latestBalances(balances, month)
  const assets = sum(latest.filter((amount) => amount > 0))
  const debts = sum(latest.filter((amount) => amount < 0).map((amount) => 0 - amount))

  return { month, assets, debts, net: milliunits(assets - debts), debtRatio: ratioOf(debts, assets) }
}

export const netWorth = (
  balances: ReadonlyArray<AccountMonth>,
  months: ReadonlyArray<Month>
): ReadonlyArray<NetWorthMonth> =>
  months.map((month, index) => {
    const now = standing(balances, month)

    const before = Option.match(Array.get(months, index - 1), {
      onNone: () => 0,
      onSome: (earlier) => standing(balances, earlier).net
    })

    return { ...now, change: milliunits(now.net - before) }
  })
