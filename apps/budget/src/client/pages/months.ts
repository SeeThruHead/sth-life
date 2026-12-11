import { Array, Option } from "effect"
import type { MonthChoice, MonthSteps } from "../components/reports/MonthStrip.ts"
import type { Cell } from "../components/reports/IncomeExpenseTable.ts"
import { money, monthTitle } from "../lib/format.ts"
import type { Month } from "../../kernel/Month.ts"
import { shortMonth } from "./reports/props.ts"

export const chosenIndex = (count: number, selected: number | null): number =>
  selected === null ? count - 1 : Math.min(selected, count - 1)

const stepFor = (count: number): number => (count <= 12 ? 1 : Math.ceil(count / 8))

const yearOf = (month: Month): string => month.slice(0, 4)

export const monthChoices = (months: ReadonlyArray<Month>, index: number): ReadonlyArray<MonthChoice> => {
  const step = stepFor(months.length)

  return months.map((month, at) => {
    const labelled = at % step === 0

    const newYear = Option.match(Array.get(months, at - step), {
      onNone: () => true,
      onSome: (before) => yearOf(before) !== yearOf(month)
    })

    return {
      label: labelled ? monthTitle(month).slice(0, 3) : "",
      year: labelled && newYear ? yearOf(month) : "",
      name: shortMonth(monthTitle(month)),
      selected: at === index
    }
  })
}

export const signed = (amount: number): Cell => ({
  text: `${amount > 0 ? "+" : ""}${money(amount)}`,
  negative: amount < 0
})

export const stepsAround = (count: number, index: number): MonthSteps => ({
  previous: index > 0 ? Option.some(index - 1) : Option.none(),
  next: index < count - 1 ? Option.some(index + 1) : Option.none()
})
