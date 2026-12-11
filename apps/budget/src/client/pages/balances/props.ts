import { Array, Option as Maybe } from "effect"
import type { BalanceLine, BalanceProps } from "../../components/reports/BalanceReport.ts"
import { balanceSeries, changeAt, combined, owed, trend, valueAt } from "../../../domains/transactions/Balances.ts"
import type { BudgetView } from "../../../features/transactions/View.ts"
import type { AccountId } from "../../../kernel/Ids.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { monthOf, monthsBetween } from "../../../kernel/Month.ts"
import type { Line, Series } from "../../../domains/transactions/Balances.ts"
import { money, monthTitle } from "../../lib/format.ts"
import { lines } from "../../lib/lineChart.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Month } from "../../../kernel/Month.ts"
import { colouredApart, combinedColour, trendColour } from "../../components/reports/palette.ts"
import type { Coloured } from "../../components/reports/palette.ts"
import { chosenIndex, monthChoices, signed, stepsAround } from "../months.ts"
import { Message } from "./update.ts"
import type { Model, Option } from "./update.ts"

const size = { width: 720, height: 260 }

const options: ReadonlyArray<readonly [Option, string]> = [
  ["combine", "Combine"],
  ["steps", "Steps"],
  ["trend", "Trend"]
]

type Drawn = { readonly key: string; readonly line: Line<string>; readonly colour: string; readonly dashed: boolean }

const drawn = (
  shown: ReadonlyArray<Coloured<Series<string>>>,
  total: Line<string>,
  ui: Model
): ReadonlyArray<Drawn> => {
  const base = ui.on.includes("combine")
    ? [{ key: "combined", line: total, colour: combinedColour, dashed: false }]
    : shown.map((entry) => ({ key: entry.item.key, line: entry.item, colour: entry.colour, dashed: false }))

  return ui.on.includes("trend")
    ? [
        ...base,
        {
          key: "trend",
          line: { name: "Trend", values: trend(total.values).map((value) => milliunits(value)) },
          colour: trendColour,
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
  const index = chosenIndex(months.length, ui.selected)
  const accounts = colouredApart(all, owed)
  const shown = accounts.filter((entry) => !ui.hidden.includes(entry.item.key))

  const total = combined(
    shown.map((entry) => entry.item),
    "Combined"
  )

  const chosen = drawn(shown, total, ui)

  const geometry = lines(
    chosen.map((entry) => entry.line.values),
    size,
    ui.on.includes("steps")
  )

  const totalAt = valueAt(total, index)

  return {
    header: {
      month: titleOf(Array.get(months, index)),
      total: { text: money(totalAt), negative: totalAt < 0 },
      change: Maybe.map(changeAt(total, index), signed)
    },
    accounts: accounts.map((entry) => ({
      name: entry.item.name,
      colour: entry.colour,
      shown: !ui.hidden.includes(entry.item.key),
      onPress: Message.ToggledAccount({ key: entry.item.key })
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
      value: money(valueAt(entry.line, index))
    })),
    zero: geometry.zero,
    marker: Array.get(geometry.across, index),
    size,
    months: monthChoices(months, index),
    steps: stepsAround(months.length, index),
    select: (at) => Message.Selected({ index: at })
  }
}

export type ReportSource = {
  readonly firstMonth: Month
  readonly today: Day
  readonly accounts: ReadonlyArray<{ readonly id: AccountId; readonly name: string; readonly closed: boolean }>
  readonly balances: BudgetView["balances"]
}

export const reportSeries = (
  source: ReportSource
): { readonly series: ReadonlyArray<Series<string>>; readonly months: ReadonlyArray<Month> } => {
  const months = monthsBetween(source.firstMonth, monthOf(source.today))

  return {
    months,
    series: balanceSeries(
      source.balances,
      months,
      source.accounts.filter((account) => !account.closed)
    )
  }
}
