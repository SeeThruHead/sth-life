import { Array, Option } from "effect"
import type { NetWorthHeader, NetWorthProps } from "../../components/reports/NetWorthReport.ts"
import { netWorth } from "../../../domains/transactions/NetWorth.ts"
import type { NetWorthMonth } from "../../../domains/transactions/NetWorth.ts"
import type { BudgetView } from "../../../features/transactions/View.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { monthOf, monthsBetween } from "../../../kernel/Month.ts"
import type { Month } from "../../../kernel/Month.ts"
import { chart } from "../../lib/barChart.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { chosenIndex, monthChoices, signed, stepsAround } from "../months.ts"
import type { Model } from "./update.ts"

export const size = { width: 720, height: 260 }

const nothing: NetWorthHeader = {
  month: "",
  assets: money(0),
  debts: money(0),
  ratio: "–",
  net: { text: money(0), negative: false },
  change: signed(0)
}

const headerOf = (month: NetWorthMonth): NetWorthHeader => ({
  month: monthTitle(month.month),
  assets: money(month.assets),
  debts: money(month.debts),
  ratio: month.debtRatio === null ? "–" : `${Math.round(month.debtRatio * 100)}%`,
  net: { text: money(month.net), negative: month.net < 0 },
  change: signed(month.change)
})

export const netWorthProps = (
  months: ReadonlyArray<NetWorthMonth>,
  ui: Model
): Omit<NetWorthProps<never>, "messages"> => {
  const index = chosenIndex(months.length, ui.selected)

  return {
    header: Option.match(Array.get(months, index), { onNone: () => nothing, onSome: headerOf }),
    months: monthChoices(
      months.map((month) => month.month),
      index
    ),
    steps: stepsAround(months.length, index),
    geometry: chart(
      months.map((month) => ({ assets: month.assets, debts: month.debts, net: month.net })),
      size,
      ui.flipped
    ),
    size,
    flipped: ui.flipped
  }
}

export type NetWorthSource = {
  readonly firstMonth: Month
  readonly today: Day
  readonly balances: BudgetView["balances"]
}

export const netWorthFrom = (source: NetWorthSource): ReadonlyArray<NetWorthMonth> =>
  netWorth(source.balances, monthsBetween(source.firstMonth, monthOf(source.today)))
