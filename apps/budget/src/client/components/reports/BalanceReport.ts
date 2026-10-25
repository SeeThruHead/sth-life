import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { Size } from "../../lib/barChart.ts"

const styles = stylex.create({
  report: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "16px",
    fontFamily: shape.fontBody,
    color: colors.ink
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
  spacer: { flex: 1 },
  chart: { width: "100%", height: "260px", display: "block", overflow: "visible" },
  axis: { display: "flex", justifyContent: "space-between", fontSize: "11px", color: colors.inkFaint },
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
  readonly last: string
  readonly dashed: boolean
}

export type AccountToggle<M> = {
  readonly name: string
  readonly colour: string
  readonly shown: boolean
  readonly onPress: M
}

export type BalanceProps<M> = {
  readonly accounts: ReadonlyArray<AccountToggle<M>>
  readonly options: ReadonlyArray<{ readonly name: string; readonly on: boolean; readonly onPress: M }>
  readonly lines: ReadonlyArray<BalanceLine>
  readonly zero: number
  readonly size: Size
  readonly from: string
  readonly to: string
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

export const BalanceReport = <M>(h: HtmlBuilder<M>, props: BalanceProps<M>): Html =>
  h.section(
    [...sx(h, styles.report), h.AriaLabel("Balance over time")],
    [
      h.div(
        [...sx(h, styles.bar), h.Role("group"), h.AriaLabel("Accounts")],
        props.accounts.map((account) => toggle(h, account.name, account.shown, account.onPress, account.colour))
      ),
      h.div(
        [...sx(h, styles.bar), h.Role("group"), h.AriaLabel("Options")],
        props.options.map((option) => toggle(h, option.name, option.on, option.onPress, null))
      ),
      h.svg(
        [
          ...sx(h, styles.chart),
          h.ViewBox(`0 0 ${props.size.width} ${props.size.height}`),
          h.PreserveAspectRatio("none"),
          h.Role("img"),
          h.AriaLabel(`Balances from ${props.from} to ${props.to}`)
        ],
        [
          h.line(
            [
              h.X1("0"),
              h.X2(String(props.size.width)),
              h.Y1(String(props.zero)),
              h.Y2(String(props.zero)),
              h.Stroke("currentColor"),
              h.StrokeWidth("1"),
              h.VectorEffect("non-scaling-stroke")
            ],
            []
          ),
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
      ),
      h.div(sx(h, styles.axis), [h.span([], [props.from]), h.span([], [props.to])]),
      h.ul(
        [...sx(h, styles.legend), h.AriaLabel("Latest balances")],
        props.lines.map((line) =>
          h.li(sxv(h, { "--swatch": line.colour }, styles.entry), [
            h.span(sx(h, styles.swatch), []),
            `${line.name}: ${line.last}`
          ])
        )
      )
    ]
  )
