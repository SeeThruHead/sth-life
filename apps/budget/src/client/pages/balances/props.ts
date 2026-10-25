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

const palette = ["#5b86b5", "#6f9a6b", "#d9a441", "#c46a4f", "#9a6fb0", "#4fa3a0"]

type Coloured = { readonly series: Series<string>; readonly colour: string }

const coloured = (all: ReadonlyArray<Series<string>>): ReadonlyArray<Coloured> =>
  Array.zipWith(
    all,
    Array.flatten(Array.replicate(palette, Math.ceil(all.length / palette.length))),
    (series, colour) => ({
      series,
      colour
    })
  )

const size = { width: 720, height: 260 }

const options: ReadonlyArray<readonly [Option, string]> = [
  ["combine", "Combine"],
  ["steps", "Steps"],
  ["trend", "Trend"]
]

type Drawn = { readonly key: string; readonly line: Line<string>; readonly colour: string; readonly dashed: boolean }

const drawn = (all: ReadonlyArray<Coloured>, ui: Model): ReadonlyArray<Drawn> => {
  const shown = all.filter((entry) => !ui.hidden.includes(entry.series.key))
  const visible = shown.map((entry) => entry.series)
  const base = ui.on.includes("combine")
    ? [{ key: "combined", line: combined(visible, "Combined"), colour: "#2f3b33", dashed: false }]
    : shown.map((entry) => ({ key: entry.series.key, line: entry.series, colour: entry.colour, dashed: false }))
  const total = combined(visible, "Trend")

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
  const accounts = coloured(all)
  const chosen = drawn(accounts, ui)
  const geometry = lines(
    chosen.map((entry) => entry.line.values),
    size,
    ui.on.includes("steps")
  )

  return {
    accounts: accounts.map((entry) => ({
      name: entry.series.name,
      colour: entry.colour,
      shown: !ui.hidden.includes(entry.series.key),
      onPress: Message.ToggledAccount({ key: entry.series.key })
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
