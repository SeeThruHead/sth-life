import type { BalanceLine, BalanceProps } from "../../components/reports/BalanceReport.ts"
import { combined, trend } from "../../../domains/transactions/Balances.ts"
import type { Series } from "../../../domains/transactions/Balances.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { lines } from "../../lib/lineChart.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Month } from "../../../kernel/Month.ts"
import { Message } from "./update.ts"
import type { Model, Option } from "./update.ts"

const palette = ["#5b86b5", "#6f9a6b", "#d9a441", "#c46a4f", "#9a6fb0", "#4fa3a0"]

const colourOf = (index: number): string => palette.slice(index % palette.length, (index % palette.length) + 1).join("")

const size = { width: 720, height: 260 }

const options: ReadonlyArray<readonly [Option, string]> = [
  ["combine", "Combine"],
  ["steps", "Steps"],
  ["trend", "Trend"]
]

type Drawn = { readonly series: Series; readonly colour: string; readonly dashed: boolean }

const drawn = (all: ReadonlyArray<Series>, ui: Model): ReadonlyArray<Drawn> => {
  const shown = all.filter((line) => !ui.hidden.includes(line.key))
  const base = ui.on.includes("combine")
    ? [{ series: combined(shown, "Combined"), colour: "#2f3b33", dashed: false }]
    : shown.map((series) => ({ series, colour: colourOf(all.indexOf(series)), dashed: false }))
  const total = combined(shown, "Trend")

  return ui.on.includes("trend")
    ? [
        ...base,
        {
          series: { ...total, key: "trend", values: trend(total.values).map((value) => milliunits(value)) },
          colour: "#8a8f5a",
          dashed: true
        }
      ]
    : base
}

export const balanceProps = (
  all: ReadonlyArray<Series>,
  months: ReadonlyArray<Month>,
  ui: Model
): BalanceProps<Message> => {
  const chosen = drawn(all, ui)
  const geometry = lines(
    chosen.map((line) => line.series.values),
    size,
    ui.on.includes("steps")
  )

  return {
    accounts: all.map((series, index) => ({
      name: series.name,
      colour: colourOf(index),
      shown: !ui.hidden.includes(series.key),
      onPress: Message.ToggledAccount({ key: series.key })
    })),
    options: options.map(([option, name]) => ({
      name,
      on: ui.on.includes(option),
      onPress: Message.ToggledOption({ option })
    })),
    lines: chosen.map((line, index): BalanceLine => ({
      key: line.series.key,
      name: line.series.name,
      colour: line.colour,
      dashed: line.dashed,
      path: geometry.paths.slice(index, index + 1).join(""),
      last: money(line.series.values.slice(-1).reduce((_, value) => value, 0))
    })),
    zero: geometry.zero,
    size,
    from: months.slice(0, 1).map(monthTitle).join(""),
    to: months.slice(-1).map(monthTitle).join("")
  }
}
