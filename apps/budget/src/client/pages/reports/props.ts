import type { Cell, IncomeExpenseProps, ReportGroup, ReportLine } from "../../components/reports/IncomeExpenseTable.ts"
import type { IncomeExpense, Row } from "../../../domains/transactions/IncomeExpense.ts"
import { money, monthTitle } from "../../lib/format.ts"
import type { Model } from "./update.ts"

const cell = (amount: number): Cell => ({ text: money(amount), negative: amount < 0 })

const lineOf = (row: Row): ReportLine => ({
  key: row.key,
  name: row.name,
  months: row.months.map(cell),
  average: cell(row.average),
  total: cell(row.total)
})

const percent = (ratio: number | null): string => (ratio === null ? "" : `${Math.round(ratio * 100)}%`)

export const shortMonth = (title: string): string => `${title.slice(0, 3)} ${title.slice(-4)}`

export const incomeExpenseProps = (report: IncomeExpense, ui: Model): Omit<IncomeExpenseProps<never>, "messages"> => ({
  months: report.months.map((month) => shortMonth(monthTitle(month))),
  income: report.income.map(lineOf),
  incomeTotal: lineOf(report.incomeTotal),
  groups: report.groups.map((group): ReportGroup => ({
    ...lineOf(group),
    collapsed: ui.collapsed.includes(group.key),
    categories: group.categories.map(lineOf)
  })),
  expenseTotal: lineOf(report.expenseTotal),
  net: lineOf(report.net),
  savings: [...report.savingsRatio, report.periodSavingsRatio, report.periodSavingsRatio].map(percent)
})
