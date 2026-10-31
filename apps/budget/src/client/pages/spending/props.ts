import { Array, Option } from "effect"
import type { SpendingProps, SpendingSlice } from "../../components/reports/SpendingReport.ts"
import { spendingReport } from "../../../domains/transactions/Spending.ts"
import type { Part, SpendingReport } from "../../../domains/transactions/Spending.ts"
import { incomeExpense } from "../../../domains/transactions/IncomeExpense.ts"
import type { Amount, GroupShape } from "../../../domains/transactions/IncomeExpense.ts"
import type { CategoryId } from "../../../kernel/Ids.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { monthOf, monthsBetween } from "../../../kernel/Month.ts"
import type { Month } from "../../../kernel/Month.ts"
import { slices } from "../../lib/donut.ts"
import { money } from "../../lib/format.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

const ring = { size: 220, thickness: 44 }

type Shown = Part<string, string>

const shown = (
  parts: ReadonlyArray<Shown>,
  opens: (part: Shown) => Option.Option<Message>
): ReadonlyArray<SpendingSlice<Message>> => {
  const paths = slices(
    parts.map((part) => part.share),
    ring
  )

  return Array.zipWith(parts, paths, (part, path) => ({
    key: part.key,
    name: part.name,
    amount: money(part.amount),
    percent: `${Math.round(part.share * 100)}%`,
    width: `${Math.max(Math.round(part.share * 100), 1)}%`,
    path,
    onPress: opens(part)
  }))
}

export const spendingProps = (report: SpendingReport<string>, ui: Model): SpendingProps<Message> => {
  const common = { view: ui.view, show: (view: Model["view"]) => Message.Showed({ view }) }

  return Option.match(
    Array.findFirst(report.groups, (group) => group.key === ui.group),
    {
      onNone: () => ({
        ...common,
        title: "All groups",
        total: money(report.total),
        perMonth: money(report.perMonth),
        slices: shown(report.groups, (part) => Option.some(Message.Opened({ key: part.key }))),
        back: Option.none()
      }),
      onSome: (group) => ({
        ...common,
        title: group.name,
        total: money(group.amount),
        perMonth: money(group.perMonth),
        slices: shown(group.categories, () => Option.none()),
        back: Option.some(Message.WentBack())
      })
    }
  )
}

export type SpendingSource = {
  readonly firstMonth: Month
  readonly today: Day
  readonly groups: ReadonlyArray<GroupShape<string>>
  readonly activity: ReadonlyArray<Amount<CategoryId>>
}

export const spendingFrom = (source: SpendingSource): SpendingReport<string> =>
  spendingReport(
    incomeExpense(monthsBetween(source.firstMonth, monthOf(source.today)), [], source.activity, source.groups, String)
  )
