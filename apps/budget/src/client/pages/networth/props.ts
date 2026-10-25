import type { NetWorthProps } from "../../components/reports/NetWorthReport.ts"
import type { NetWorthMonth } from "../../../domains/transactions/NetWorth.ts"
import { chart } from "../../lib/barChart.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { shortMonth } from "../reports/props.ts"
import type { Model } from "./update.ts"

export const size = { width: 720, height: 260 }

const signed = (amount: number) => ({ text: `${amount > 0 ? "+" : ""}${money(amount)}`, negative: amount < 0 })

const chosen = (months: ReadonlyArray<NetWorthMonth>, ui: Model): number =>
  ui.selected === null ? months.length - 1 : Math.min(ui.selected, months.length - 1)

export const netWorthProps = (
  months: ReadonlyArray<NetWorthMonth>,
  ui: Model
): Omit<NetWorthProps<never>, "messages"> => {
  const index = chosen(months, ui)
  const shown = months.slice(index, index + 1)

  return {
    header: {
      month: shown.map((month) => monthTitle(month.month)).join(""),
      assets: money(shown.reduce((total, month) => total + month.assets, 0)),
      debts: money(shown.reduce((total, month) => total + month.debts, 0)),
      ratio: shown.map((month) => (month.debtRatio === null ? "–" : `${Math.round(month.debtRatio * 100)}%`)).join(""),
      net: {
        text: money(shown.reduce((total, month) => total + month.net, 0)),
        negative: shown.some((month) => month.net < 0)
      },
      change: signed(shown.reduce((total, month) => total + month.change, 0))
    },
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
