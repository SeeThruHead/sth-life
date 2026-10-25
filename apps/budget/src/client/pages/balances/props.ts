import { Array, Option as Maybe } from "effect"
import type { BalanceLine, BalanceProps } from "../../components/reports/BalanceReport.ts"
import { combined, trend } from "../../../domains/transactions/Balances.ts"
import type { Line, Series } from "../../../domains/transactions/Balances.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { lines } from "../../lib/lineChart.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Month } from "../../../kernel/Month.ts"
import { Message } from "./update.ts"
import type { Model, Option } from "./update.ts"

const colourOf = (index: number): string => `hsl(${Math.round((210 + index * 137.5) % 360)}deg 38% 50%)`

const size = { width: 720, height: 260 }

const options: ReadonlyArray<readonly [Option, string]> = [
  ["combine", "Combine"],
  ["steps", "Steps"],
  ["trend", "Trend"]
]

type Drawn = { readonly key: string; readonly line: Line<string>; readonly colour: string; readonly dashed: boolean }

const drawn = (all: ReadonlyArray<Series<string>>, ui: Model): ReadonlyArray<Drawn> => {
  const shown = all.filter((series) => !ui.hidden.includes(series.key))
  const base = ui.on.includes("combine")
    ? [{ key: "combined", line: combined(shown, "Combined"), colour: "#2f3b33", dashed: false }]
    : shown.map((series) => ({ key: series.key, line: series, colour: colourOf(all.indexOf(series)), dashed: false }))
  const total = combined(shown, "Trend")

  return ui.on.includes("trend")
    ? [
        ...base,
        {
          key: "trend",
          line: { ...total, values: trend(total.values).map((value) => milliunits(value)) },
          colour: "#8a8f5a",
          dashed: true
        }
      ]
    : base
}

const titleOf = (month: Maybe.Option<Month>): string => Maybe.match(month, { onNone: () => "", onSome: monthTitle })

export const balanceProps = (
  all: ReadonlyArray<Series<string>>,
  months: ReadonlyArray<Month>,
  ui: Model
): BalanceProps<Message> => {
  const chosen = drawn(all, ui)
  const geometry = lines(
    chosen.map((entry) => entry.line.values),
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
    lines: Array.zipWith(chosen, geometry.paths, (entry, path): BalanceLine => ({
      key: entry.key,
      name: entry.line.name,
      colour: entry.colour,
      dashed: entry.dashed,
      path,
      last: money(Maybe.getOrElse(Array.last(entry.line.values), () => 0))
    })),
    zero: geometry.zero,
    size,
    from: titleOf(Array.head(months)),
    to: titleOf(Array.last(months))
  }
}
