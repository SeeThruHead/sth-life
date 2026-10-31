import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  report: {
    padding: "16px",
    backgroundColor: colors.surface,
    borderRadius: shape.radiusRow,
    boxShadow: `0 0 0 1px ${colors.line}`
  },
  frame: {
    overflow: "auto",
    maxWidth: "100%",
    backgroundColor: colors.surface
  },
  table: {
    borderCollapse: "collapse",
    fontFamily: shape.fontBody,
    fontSize: "13px",
    color: colors.ink,
    fontVariantNumeric: "tabular-nums",
    minWidth: "100%"
  },
  head: { position: "sticky", top: 0, zIndex: 1, backgroundColor: colors.empty },
  headCell: {
    paddingBlock: "8px",
    paddingInline: "12px",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint,
    textAlign: "right",
    whiteSpace: "nowrap",
    borderBottom: `1px solid ${colors.line}`
  },
  nameHead: { textAlign: "left", position: "sticky", left: 0, backgroundColor: colors.empty },
  section: {
    paddingBlock: "10px 4px",
    paddingInline: "12px",
    fontSize: "12px",
    fontWeight: 750,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkSoft,
    textAlign: "left",
    backgroundColor: colors.bg,
    borderBottom: `1px solid ${colors.line}`
  },
  sectionFill: { backgroundColor: colors.bg, borderBottom: `1px solid ${colors.line}` },
  cell: { paddingBlock: "6px", paddingInline: "12px", textAlign: "right", whiteSpace: "nowrap" },
  name: {
    textAlign: "left",
    position: "sticky",
    left: 0,
    backgroundColor: colors.surface,
    minWidth: "180px",
    maxWidth: "240px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    boxShadow: `inset -1px 0 0 ${colors.line}`
  },
  child: { paddingLeft: "32px", color: colors.inkSoft },
  group: { fontWeight: 650 },
  total: { fontWeight: 750, borderTop: `1px solid ${colors.line}` },
  net: { fontWeight: 800, borderTop: `2px solid ${colors.line}` },
  negative: { color: colors.clay },
  muted: { color: colors.inkFaint },
  toggle: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    cursor: "pointer"
  },
  bar: { display: "flex", justifyContent: "flex-end", gap: "6px", paddingBlock: "8px", paddingInline: "12px" }
})

export type Cell = { readonly text: string; readonly negative: boolean }

export type ReportLine = {
  readonly key: string
  readonly name: string
  readonly months: ReadonlyArray<Cell>
  readonly average: Cell
  readonly total: Cell
}

export type ReportGroup = ReportLine & { readonly collapsed: boolean; readonly categories: ReadonlyArray<ReportLine> }

export type IncomeExpenseProps<M> = {
  readonly months: ReadonlyArray<string>
  readonly income: ReadonlyArray<ReportLine>
  readonly incomeTotal: ReportLine
  readonly groups: ReadonlyArray<ReportGroup>
  readonly expenseTotal: ReportLine
  readonly net: ReportLine
  readonly savings: ReadonlyArray<string>
  readonly messages: { readonly toggle: (key: string) => M; readonly expandAll: M; readonly collapseAll: M }
}

const amount = <M>(h: HtmlBuilder<M>, cell: Cell, ...extra: ReadonlyArray<stylex.StyleXStyles | false>): Html =>
  h.td(sx(h, styles.cell, cell.negative && styles.negative, ...extra), [cell.text])

const cells = <M>(h: HtmlBuilder<M>, line: ReportLine, extra: ReadonlyArray<stylex.StyleXStyles | false>) => [
  ...line.months.map((cell) => amount(h, cell, ...extra)),
  amount(h, line.average, ...extra),
  amount(h, line.total, ...extra)
]

const row = <M>(
  h: HtmlBuilder<M>,
  line: ReportLine,
  name: Html | string,
  ...extra: ReadonlyArray<stylex.StyleXStyles | false>
): Html =>
  h.tr(
    [h.DataAttribute("line", line.key)],
    [h.th([...sx(h, styles.cell, styles.name, ...extra), h.Scope("row")], [name]), ...cells(h, line, extra)]
  )

const section = <M>(h: HtmlBuilder<M>, title: string, width: number): Html =>
  h.tr(
    [],
    [
      h.th([...sx(h, styles.name, styles.section), h.Scope("colgroup")], [title]),
      h.td([...sx(h, styles.sectionFill), h.Colspan(width - 1)], [])
    ]
  )

const groupRows = <M>(h: HtmlBuilder<M>, group: ReportGroup, props: IncomeExpenseProps<M>): ReadonlyArray<Html> => [
  row(
    h,
    group,
    h.button(
      [
        ...sx(h, styles.toggle),
        h.Type("button"),
        h.AriaExpanded(!group.collapsed),
        h.OnClick(props.messages.toggle(group.key))
      ],
      [Icon(h, { name: group.collapsed ? "chevronRight" : "chevronDown", size: 14 }), group.name]
    ),
    styles.group
  ),
  ...(group.collapsed ? [] : group.categories.map((line) => row(h, line, line.name, styles.child)))
]

export const IncomeExpenseTable = <M>(h: HtmlBuilder<M>, props: IncomeExpenseProps<M>): Html => {
  const width = props.months.length + 3

  return h.div(sx(h, styles.report), [
    h.div(sx(h, styles.bar), [
      SmallButton(h, { label: "Expand all", tone: "quiet", onPress: props.messages.expandAll }),
      SmallButton(h, { label: "Collapse all", tone: "quiet", onPress: props.messages.collapseAll })
    ]),
    h.div(sx(h, styles.frame), [
      h.table(
        [...sx(h, styles.table), h.AriaLabel("Income vs expense")],
        [
          h.thead(sx(h, styles.head), [
            h.tr(
              [],
              [
                h.th([...sx(h, styles.headCell, styles.nameHead), h.Scope("col")], ["Category"]),
                ...[...props.months, "Average", "Total"].map((label) =>
                  h.th([...sx(h, styles.headCell), h.Scope("col")], [label])
                )
              ]
            )
          ]),
          h.tbody(
            [],
            [
              section(h, "Income", width),
              ...props.income.map((line) => row(h, line, line.name)),
              row(h, props.incomeTotal, props.incomeTotal.name, styles.total),
              section(h, "Expenses", width),
              ...props.groups.flatMap((group) => groupRows(h, group, props)),
              row(h, props.expenseTotal, props.expenseTotal.name, styles.total),
              row(h, props.net, props.net.name, styles.net),
              h.tr(
                [h.DataAttribute("line", "savings")],
                [
                  h.th([...sx(h, styles.cell, styles.name, styles.muted), h.Scope("row")], ["Savings ratio"]),
                  ...props.savings.map((text) => h.td(sx(h, styles.cell, styles.muted), [text]))
                ]
              )
            ]
          )
        ]
      )
    ])
  ])
}
