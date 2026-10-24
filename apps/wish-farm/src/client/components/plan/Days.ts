import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

export type EventTone = "in" | "out" | "save" | "wish" | "celebrate" | "ends" | "warning"

const styles = stylex.create({
  month: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    margin: "22px 0 6px",
    fontFamily: shape.fontDisplay,
    fontSize: "18px",
    fontWeight: shape.displayWeight
  },
  monthRule: { flex: 1, height: "1px", backgroundColor: colors.line },
  day: {
    display: "grid",
    gridTemplateColumns: "84px minmax(0, 1fr)",
    columnGap: "14px",
    paddingBlock: "10px",
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line
  },
  dayFirst: { borderTopWidth: 0 },
  daySelected: { backgroundColor: colors.empty, borderRadius: shape.radiusControl, paddingInline: "8px" },
  date: { fontSize: "14px", fontWeight: 700 },
  cash: { fontSize: "12px", color: colors.inkSoft, marginTop: "2px" },
  events: { display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 },
  line: { display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", minWidth: 0 },
  dot: { width: "9px", height: "9px", borderRadius: "999px", flexShrink: 0 },
  label: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  amount: { fontVariantNumeric: "tabular-nums", fontWeight: 650 },
  amountIn: { color: colors.sage },
  amountMuted: { color: colors.inkSoft },
  in: { backgroundColor: colors.sage },
  out: { backgroundColor: colors.sky },
  save: { backgroundColor: colors.accent, opacity: 0.55 },
  wish: { backgroundColor: colors.accent },
  celebrate: { backgroundColor: colors.sand },
  ends: { backgroundColor: colors.plum },
  warning: { backgroundColor: colors.clay }
})

export const toneStyles = {
  in: styles.in,
  out: styles.out,
  save: styles.save,
  wish: styles.wish,
  celebrate: styles.celebrate,
  ends: styles.ends,
  warning: styles.warning
}

export type MonthDividerProps = { readonly name: string }

export const MonthDivider = <M>(h: HtmlBuilder<M>, props: MonthDividerProps): Html =>
  h.h2(sx(h, styles.month), [h.span([], [props.name]), h.span([...sx(h, styles.monthRule), h.AriaHidden(true)], [])])

export type DayBlockProps = {
  readonly date: string
  readonly cash: string
  readonly first?: boolean
  readonly selected?: boolean
  readonly children: ReadonlyArray<Html>
}

export const DayBlock = <M>(h: HtmlBuilder<M>, props: DayBlockProps): Html =>
  h.section(
    [
      ...sx(h, styles.day, props.first === true && styles.dayFirst, props.selected === true && styles.daySelected),
      h.AriaLabel(props.date)
    ],
    [
      h.div([], [h.div(sx(h, styles.date), [props.date]), h.div(sx(h, styles.cash), [props.cash])]),
      h.div(sx(h, styles.events), props.children)
    ]
  )

export type EventLineProps = {
  readonly tone: EventTone
  readonly label: string
  readonly amount: string
}

export const EventLine = <M>(h: HtmlBuilder<M>, props: EventLineProps): Html =>
  h.div(sx(h, styles.line), [
    h.span([...sx(h, styles.dot, toneStyles[props.tone]), h.AriaHidden(true)], []),
    h.span(sx(h, styles.label), [props.tone === "celebrate" ? `🎉 ${props.label}` : props.label]),
    h.span(sx(h, styles.amount, props.tone === "in" && styles.amountIn, props.tone !== "in" && styles.amountMuted), [
      props.amount
    ])
  ])
