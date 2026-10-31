import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { Geometry, Size } from "../../lib/barChart.ts"
import type { Cell } from "./IncomeExpenseTable.ts"
import { MonthStepper, MonthStrip } from "./MonthStrip.ts"
import type { MonthChoice, MonthSteps } from "./MonthStrip.ts"
import { Stat, Stats } from "./Stat.ts"

const styles = stylex.create({
  report: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "16px",
    fontFamily: shape.fontBody,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: shape.radiusRow,
    boxShadow: `0 0 0 1px ${colors.line}`
  },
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
  flipOn: { borderColor: colors.accent, backgroundColor: colors.accent, color: colors.accentInk },
  chart: { width: "100%", height: "240px", display: "block", overflow: "visible" }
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
  readonly months: ReadonlyArray<MonthChoice>
  readonly steps: MonthSteps
  readonly geometry: Geometry
  readonly size: Size
  readonly flipped: boolean
  readonly messages: { readonly select: (index: number) => M; readonly flip: M }
}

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
      Stats(h, [
        Stat(h, {
          label: `Net worth, ${props.header.month}`,
          value: props.header.net.text,
          headline: true,
          tone: props.header.net.negative ? "negative" : "plain"
        }),
        MonthStepper(h, props.steps, props.messages.select),
        Stat(h, {
          label: "Change",
          value: props.header.change.text,
          headline: false,
          tone: props.header.change.negative ? "negative" : "positive"
        }),
        Stat(h, { label: "Assets", value: props.header.assets, headline: false, tone: "plain" }),
        Stat(h, { label: "Debts", value: props.header.debts, headline: false, tone: "plain" }),
        Stat(h, { label: "Debt ratio", value: props.header.ratio, headline: false, tone: "plain" }),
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
      MonthStrip(h, props.months, props.messages.select)
    ]
  )
