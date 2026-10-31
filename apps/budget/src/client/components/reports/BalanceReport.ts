import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Option } from "effect"
import type { Size } from "../../lib/barChart.ts"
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
  bar: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" },
  toggle: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    paddingBlock: "5px",
    paddingInline: "10px",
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
  on: { borderColor: colors.accent, backgroundColor: colors.accent, color: colors.surface },
  swatch: {
    boxSizing: "content-box",
    width: "8px",
    height: "8px",
    borderRadius: "4px",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: colors.surface,
    backgroundColor: "var(--swatch)",
    boxShadow: `0 0 0 1px ${colors.line}`
  },
  chart: { width: "100%", height: "260px", display: "block", overflow: "visible" },
  legend: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexWrap: "wrap",
    gap: "6px 16px",
    fontSize: "13px",
    fontVariantNumeric: "tabular-nums"
  },
  entry: { display: "inline-flex", alignItems: "center", gap: "6px" }
})

export type BalanceLine = {
  readonly key: string
  readonly name: string
  readonly colour: string
  readonly path: string
  readonly value: string
  readonly dashed: boolean
}

export type AccountToggle<M> = {
  readonly name: string
  readonly colour: string
  readonly shown: boolean
  readonly onPress: M
}

export type BalanceHeader = {
  readonly month: string
  readonly total: Cell
  readonly change: Option.Option<Cell>
}

export type BalanceProps<M> = {
  readonly header: BalanceHeader
  readonly accounts: ReadonlyArray<AccountToggle<M>>
  readonly options: ReadonlyArray<{ readonly name: string; readonly on: boolean; readonly onPress: M }>
  readonly lines: ReadonlyArray<BalanceLine>
  readonly zero: number
  readonly marker: Option.Option<number>
  readonly size: Size
  readonly months: ReadonlyArray<MonthChoice>
  readonly steps: MonthSteps
  readonly select: (index: number) => M
}

const toggle = <M>(h: HtmlBuilder<M>, name: string, on: boolean, onPress: M, swatch: string | null): Html =>
  h.button(
    [
      ...sxv(h, { "--swatch": swatch ?? "transparent" }, styles.toggle, on && styles.on),
      h.Type("button"),
      h.AriaPressed(on ? "true" : "false"),
      h.OnClick(onPress)
    ],
    [...(swatch === null ? [] : [h.span(sx(h, styles.swatch), [])]), name]
  )

const rule = <M>(h: HtmlBuilder<M>, ends: { x1: number; x2: number; y1: number; y2: number }, dashed: boolean) =>
  h.line(
    [
      h.X1(String(ends.x1)),
      h.X2(String(ends.x2)),
      h.Y1(String(ends.y1)),
      h.Y2(String(ends.y2)),
      h.Stroke("currentColor"),
      h.StrokeWidth("1"),
      h.VectorEffect("non-scaling-stroke"),
      ...(dashed ? [h.Attribute("stroke-dasharray", "3 3")] : [])
    ],
    []
  )

const chart = <M>(h: HtmlBuilder<M>, props: BalanceProps<M>): Html =>
  h.svg(
    [
      ...sx(h, styles.chart),
      h.ViewBox(`0 0 ${props.size.width} ${props.size.height}`),
      h.PreserveAspectRatio("none"),
      h.Role("img"),
      h.AriaLabel(`Balances by month, ${props.header.month} selected: ${props.header.total.text}`)
    ],
    [
      rule(h, { x1: 0, x2: props.size.width, y1: props.zero, y2: props.zero }, false),
      ...Option.toArray(props.marker).map((x) => rule(h, { x1: x, x2: x, y1: 0, y2: props.size.height }, true)),
      ...props.lines.map((line) =>
        h.path(
          [
            h.D(line.path),
            h.Fill("none"),
            h.Stroke(line.colour),
            h.StrokeWidth("2"),
            h.VectorEffect("non-scaling-stroke"),
            ...(line.dashed ? [h.Attribute("stroke-dasharray", "6 4")] : [])
          ],
          []
        )
      )
    ]
  )

export const BalanceReport = <M>(h: HtmlBuilder<M>, props: BalanceProps<M>): Html =>
  h.section(
    [...sx(h, styles.report), h.AriaLabel("Balance over time")],
    [
      Stats(h, [
        Stat(h, {
          label: `Balance, ${props.header.month}`,
          value: props.header.total.text,
          headline: true,
          tone: props.header.total.negative ? "negative" : "plain"
        }),
        MonthStepper(h, props.steps, props.select),
        Stat(
          h,
          Option.match(props.header.change, {
            onNone: () => ({ label: "Change", value: "–", headline: false, tone: "plain" as const }),
            onSome: (change) => ({
              label: "Change",
              value: change.text,
              headline: false,
              tone: change.negative ? ("negative" as const) : ("positive" as const)
            })
          })
        )
      ]),
      h.div(
        [...sx(h, styles.bar), h.Role("group"), h.AriaLabel("Accounts")],
        props.accounts.map((account) => toggle(h, account.name, account.shown, account.onPress, account.colour))
      ),
      h.div(
        [...sx(h, styles.bar), h.Role("group"), h.AriaLabel("Options")],
        props.options.map((option) => toggle(h, option.name, option.on, option.onPress, null))
      ),
      chart(h, props),
      MonthStrip(h, props.months, props.select),
      h.ul(
        [...sx(h, styles.legend), h.AriaLabel(`Balances, ${props.header.month}`)],
        props.lines.map((line) =>
          h.li(sxv(h, { "--swatch": line.colour }, styles.entry), [
            h.span(sx(h, styles.swatch), []),
            `${line.name}: ${line.value}`
          ])
        )
      )
    ]
  )
