import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { Geometry, Size } from "../../lib/barChart.ts"
import type { Cell } from "./IncomeExpenseTable.ts"

const styles = stylex.create({
  report: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "16px",
    fontFamily: shape.fontBody,
    color: colors.ink
  },
  stats: { display: "flex", flexWrap: "wrap", gap: "8px 24px", alignItems: "flex-end" },
  stat: { display: "flex", flexDirection: "column", gap: "2px", fontVariantNumeric: "tabular-nums" },
  label: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  value: { fontSize: "18px", fontWeight: 700 },
  headline: { fontSize: "24px", fontWeight: 800 },
  negative: { color: colors.clay },
  positive: { color: colors.sage },
  flip: {
    marginLeft: "auto",
    paddingBlock: "6px",
    paddingInline: "12px",
    borderRadius: shape.radiusControl,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.inkSoft,
    font: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  flipOn: { borderColor: colors.accent, color: colors.accent },
  chart: { width: "100%", height: "240px", display: "block", overflow: "visible" },
  year: { display: "block", fontSize: "9px", color: colors.inkFaint },
  months: { display: "grid", gridTemplateColumns: "repeat(var(--count), minmax(0, 1fr))" },
  month: {
    paddingBlock: "4px",
    paddingInline: 0,
    minWidth: 0,
    borderWidth: 0,
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: colors.inkFaint,
    font: "inherit",
    fontSize: "10px",
    cursor: "pointer",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis"
  },
  monthOn: { color: colors.ink, fontWeight: 700, backgroundColor: colors.railHover }
})

export type NetWorthHeader = {
  readonly month: string
  readonly assets: string
  readonly debts: string
  readonly ratio: string
  readonly net: Cell
  readonly change: Cell
}

export type NetWorthProps<M> = {
  readonly header: NetWorthHeader
  readonly months: ReadonlyArray<{
    readonly label: string
    readonly year: string
    readonly name: string
    readonly selected: boolean
  }>
  readonly geometry: Geometry
  readonly size: Size
  readonly flipped: boolean
  readonly messages: { readonly select: (index: number) => M; readonly flip: M }
}

const stat = <M>(
  h: HtmlBuilder<M>,
  label: string,
  value: string,
  ...extra: ReadonlyArray<stylex.StyleXStyles | false>
) => h.div(sx(h, styles.stat), [h.span(sx(h, styles.label), [label]), h.span(sx(h, styles.value, ...extra), [value])])

const box = <M>(h: HtmlBuilder<M>, fill: string, part: Geometry["assets"][number]) =>
  h.rect(
    [
      h.X(String(part.x)),
      h.Y(String(part.y)),
      h.Width(String(part.width)),
      h.Height(String(part.height)),
      h.Fill(fill),
      h.Rx("2")
    ],
    []
  )

const chart = <M>(h: HtmlBuilder<M>, props: NetWorthProps<M>): Html =>
  h.svg(
    [
      ...sx(h, styles.chart),
      h.ViewBox(`0 0 ${props.size.width} ${props.size.height}`),
      h.PreserveAspectRatio("none"),
      h.Role("img"),
      h.AriaLabel(`Net worth by month, ${props.header.month} selected: ${props.header.net.text}`)
    ],
    [
      ...props.geometry.assets.map((part) => box(h, "var(--asset-colour, #6f9a6b)", part)),
      ...props.geometry.debts.map((part) => box(h, "var(--debt-colour, #c46a4f)", part)),
      h.line(
        [
          h.X1("0"),
          h.X2(String(props.size.width)),
          h.Y1(String(props.geometry.zero)),
          h.Y2(String(props.geometry.zero)),
          h.Stroke("currentColor"),
          h.StrokeWidth("1"),
          h.VectorEffect("non-scaling-stroke")
        ],
        []
      ),
      h.polyline(
        [
          h.Points(props.geometry.line.map((point) => `${point.x},${point.y}`).join(" ")),
          h.Fill("none"),
          h.Stroke("currentColor"),
          h.StrokeWidth("2"),
          h.VectorEffect("non-scaling-stroke")
        ],
        []
      )
    ]
  )

export const NetWorthReport = <M>(h: HtmlBuilder<M>, props: NetWorthProps<M>): Html =>
  h.section(
    [...sx(h, styles.report), h.AriaLabel("Net worth")],
    [
      h.div(sx(h, styles.stats), [
        stat(
          h,
          `Net worth, ${props.header.month}`,
          props.header.net.text,
          styles.headline,
          props.header.net.negative && styles.negative
        ),
        stat(h, "Change", props.header.change.text, props.header.change.negative ? styles.negative : styles.positive),
        stat(h, "Assets", props.header.assets),
        stat(h, "Debts", props.header.debts),
        stat(h, "Debt ratio", props.header.ratio),
        h.button(
          [
            ...sx(h, styles.flip, props.flipped && styles.flipOn),
            h.Type("button"),
            h.AriaPressed(props.flipped ? "true" : "false"),
            h.OnClick(props.messages.flip)
          ],
          ["Flip debt"]
        )
      ]),
      chart(h, props),
      h.div(
        [
          ...sx(h, styles.months),
          h.Style({ "--count": String(props.months.length) }),
          h.Role("group"),
          h.AriaLabel("Months")
        ],
        props.months.map((month, index) =>
          h.button(
            [
              ...sx(h, styles.month, month.selected && styles.monthOn),
              h.Type("button"),
              h.AriaPressed(month.selected ? "true" : "false"),
              h.AriaLabel(month.name),
              h.OnClick(props.messages.select(index))
            ],
            [month.label, ...(month.year === "" ? [] : [" ", h.span(sx(h, styles.year), [month.year])])]
          )
        )
      )
    ]
  )
