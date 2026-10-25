import type { Cell, IncomeExpenseProps, ReportGroup, ReportLine } from "../../components/reports/IncomeExpenseTable.ts"
import type { IncomeExpense, Totals } from "../../../domains/transactions/IncomeExpense.ts"
import type { Ratio } from "../../../kernel/Ratio.ts"
import { money, monthTitle } from "../../lib/format.ts"
import type { Model } from "./update.ts"

const cell = (amount: number): Cell => ({ text: money(amount), negative: amount < 0 })

const lineOf = (key: string, name: string, totals: Totals): ReportLine => ({
  key,
  name,
  months: totals.months.map(cell),
  average: cell(totals.average),
  total: cell(totals.total)
})

const percent = (ratio: Ratio | null): string => (ratio === null ? "" : `${Math.round(ratio * 100)}%`)

export const shortMonth = (title: string): string => `${title.slice(0, 3)} ${title.slice(-4)}`

export const incomeExpenseProps = <N extends string>(
  report: IncomeExpense<N>,
  ui: Model
): Omit<IncomeExpenseProps<never>, "messages"> => ({
  months: report.months.map((month) => shortMonth(monthTitle(month))),
  income: report.income.map((row) => lineOf(row.key, row.name, row)),
  incomeTotal: lineOf("Total Income", "Total Income", report.incomeTotal),
  groups: report.groups.map((group): ReportGroup => ({
    ...lineOf(group.key, group.name, group),
    collapsed: ui.collapsed.includes(group.key),
    categories: group.categories.map((row) => lineOf(row.key, row.name, row))
  })),
  expenseTotal: lineOf("Total Expenses", "Total Expenses", report.expenseTotal),
  net: lineOf("Net Income", "Net Income", report.net),
  savings: [...report.savingsRatio, report.periodSavingsRatio, report.periodSavingsRatio].map(percent)
})
