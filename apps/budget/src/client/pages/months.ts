import type { MonthChoice } from "../components/reports/MonthStrip.ts"
import type { Cell } from "../components/reports/IncomeExpenseTable.ts"
import { money, monthTitle } from "../lib/format.ts"
import type { Month } from "../../kernel/Month.ts"
import { shortMonth } from "./reports/props.ts"

export const chosenIndex = (count: number, selected: number | null): number =>
  selected === null ? count - 1 : Math.min(selected, count - 1)

export const monthChoices = (months: ReadonlyArray<Month>, index: number): ReadonlyArray<MonthChoice> =>
  months.map((month, at) => ({
    label: monthTitle(month).slice(0, 3),
    year: at === 0 || month.endsWith("-01") ? month.slice(0, 4) : "",
    name: shortMonth(monthTitle(month)),
    selected: at === index
  }))

export const signed = (amount: number): Cell => ({
  text: `${amount > 0 ? "+" : ""}${money(amount)}`,
  negative: amount < 0
})
