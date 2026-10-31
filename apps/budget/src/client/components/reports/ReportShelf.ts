import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"

const styles = stylex.create({
  shelf: { display: "flex", flexDirection: "column", gap: "18px", paddingBlock: "16px", paddingInline: "16px" }
})

export type ReportKind = "balances" | "netWorth" | "spending" | "incomeExpense"

export type ReportShelfProps<M> = {
  readonly look: Look
  readonly chosen: ReportKind
  readonly onChoose: (report: ReportKind) => M
  readonly report: Html
}

const choices: ReadonlyArray<{ readonly value: ReportKind; readonly label: string }> = [
  { value: "balances", label: "Balances" },
  { value: "netWorth", label: "Net worth" },
  { value: "spending", label: "Spending" },
  { value: "incomeExpense", label: "Income" }
]

export const ReportShelf = <M>(h: HtmlBuilder<M>, props: ReportShelfProps<M>): Html =>
  h.div(sx(h, styles.shelf), [
    Segmented(h, {
      look: props.look,
      label: "Report",
      options: choices,
      selected: props.chosen,
      onChoose: props.onChoose
    }),
    props.report
  ])
