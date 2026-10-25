import { Option } from "effect"
import type { SpendingProps, SpendingSlice } from "../../components/reports/SpendingReport.ts"
import { averageOver } from "../../../domains/transactions/Spending.ts"
import type { Share, SpendingReport } from "../../../domains/transactions/Spending.ts"
import { slices } from "../../lib/donut.ts"
import { money } from "../../lib/format.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

const ring = { size: 220, thickness: 44 }

const shown = (
  shares: ReadonlyArray<Share>,
  opens: (share: Share) => Option.Option<Message>
): ReadonlyArray<SpendingSlice<Message>> => {
  const paths = slices(
    shares.map((share) => share.share),
    ring
  )

  return shares.map((share, index) => ({
    key: share.key,
    name: share.name,
    amount: money(share.amount),
    percent: `${Math.round(share.share * 100)}%`,
    width: `${Math.max(Math.round(share.share * 100), 1)}%`,
    path: paths.slice(index, index + 1).join(""),
    onPress: opens(share)
  }))
}

export const spendingProps = (report: SpendingReport, ui: Model): SpendingProps<Message> => {
  const open = report.groups.filter((group) => group.key === ui.group)
  const common = {
    total: money(report.total),
    perMonth: money(report.perMonth),
    view: ui.view,
    show: (view: Model["view"]) => Message.Showed({ view })
  }

  return open.length === 0
    ? {
        ...common,
        title: "All groups",
        slices: shown(report.groups, (share) => Option.some(Message.Opened({ key: share.key }))),
        back: Option.none()
      }
    : {
        ...common,
        title: open.map((group) => group.name).join(""),
        total: money(open.reduce((sum, group) => sum + group.amount, 0)),
        perMonth: money(
          averageOver(
            open.reduce((sum, group) => sum + group.amount, 0),
            report.months
          )
        ),
        slices: shown(
          open.flatMap((group) => group.categories),
          () => Option.none()
        ),
        back: Option.some(Message.WentBack())
      }
}
