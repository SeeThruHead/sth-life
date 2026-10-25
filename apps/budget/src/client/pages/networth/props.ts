import { Array, Option } from "effect"
import type { NetWorthHeader, NetWorthProps } from "../../components/reports/NetWorthReport.ts"
import type { NetWorthMonth } from "../../../domains/transactions/NetWorth.ts"
import { chart } from "../../lib/barChart.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { shortMonth } from "../reports/props.ts"
import type { Model } from "./update.ts"

export const size = { width: 720, height: 260 }

const signed = (amount: number) => ({ text: `${amount > 0 ? "+" : ""}${money(amount)}`, negative: amount < 0 })

const chosen = (months: ReadonlyArray<NetWorthMonth>, ui: Model): number =>
  ui.selected === null ? months.length - 1 : Math.min(ui.selected, months.length - 1)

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
  const index = chosen(months, ui)

  return {
    header: Option.match(Array.get(months, index), { onNone: () => nothing, onSome: headerOf }),
    months: months.map((month, at) => ({
      label: monthTitle(month.month).slice(0, 3),
      year: at === 0 || month.month.endsWith("-01") ? month.month.slice(0, 4) : "",
      name: shortMonth(monthTitle(month.month)),
      selected: at === index
    })),
    geometry: chart(
      months.map((month) => ({ assets: month.assets, debts: month.debts, net: month.net })),
      size,
      ui.flipped
    ),
    size,
    flipped: ui.flipped
  }
}
