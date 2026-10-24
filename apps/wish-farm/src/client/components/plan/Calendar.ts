import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { EventTone } from "./Days.ts"

const styles = stylex.create({
  weekdays: {
    position: "sticky",
    top: 0,
    zIndex: 2,
    display: "grid",
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: "3px",
    paddingBlock: "6px",
    backgroundColor: colors.bg,
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: colors.line
  },
  weekday: { fontSize: "11px", fontWeight: 700, color: colors.inkSoft, textAlign: "center", letterSpacing: "0.04em" },
  month: { paddingTop: "18px" },
  monthHead: {
    display: "flex",
    alignItems: "baseline",
    flexWrap: "wrap",
    columnGap: "12px",
    rowGap: "2px",
    marginBottom: "8px"
  },
  monthName: { fontFamily: shape.fontDisplay, fontSize: "20px", fontWeight: shape.displayWeight, margin: 0 },
  totals: { fontSize: "12px", color: colors.inkSoft, fontVariantNumeric: "tabular-nums" },
  totalIn: { color: colors.sage, fontWeight: 650 },
  grid: { display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "3px" },
  cell: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    minHeight: "68px",
    minWidth: 0,
    padding: "3px",
    borderRadius: "8px",
    backgroundColor: colors.surface,
    overflow: "hidden"
  },
  roomy: { minHeight: "104px", padding: "5px", gap: "3px" },
  blank: { backgroundColor: "transparent" },
  past: { opacity: 0.5 },
  selected: { boxShadow: `inset 0 0 0 2px ${colors.accent}` },
  pick: {
    appearance: "none",
    alignSelf: "flex-start",
    minWidth: "22px",
    height: "22px",
    paddingInline: "4px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
    "::after": { content: '""', position: "absolute", inset: 0 }
  },
  today: { backgroundColor: colors.accent, color: colors.surface },
  chip: {
    display: "flex",
    alignItems: "baseline",
    gap: "4px",
    minWidth: 0,
    paddingInline: "3px",
    borderRadius: "4px",
    fontSize: "10px",
    lineHeight: 1.45,
    fontWeight: 600,
    color: colors.ink,
    whiteSpace: "nowrap",
    overflow: "hidden",
    pointerEvents: "none"
  },
  chipRoomy: { fontSize: "11.5px", paddingInline: "5px" },
  chipLabel: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "clip" },
  chipLabelRoomy: { textOverflow: "ellipsis" },
  chipAmount: { flexShrink: 0, fontVariantNumeric: "tabular-nums", fontWeight: 500 },
  in: { backgroundColor: `color-mix(in srgb, ${colors.sage} 26%, transparent)` },
  out: { backgroundColor: `color-mix(in srgb, ${colors.sky} 22%, transparent)` },
  save: { backgroundColor: `color-mix(in srgb, ${colors.accent} 14%, transparent)` },
  wish: { backgroundColor: `color-mix(in srgb, ${colors.accent} 30%, transparent)` },
  celebrate: { backgroundColor: `color-mix(in srgb, ${colors.sand} 40%, transparent)` },
  ends: { backgroundColor: `color-mix(in srgb, ${colors.plum} 24%, transparent)` },
  warning: { backgroundColor: `color-mix(in srgb, ${colors.clay} 32%, transparent)` },
  more: { fontSize: "10px", fontWeight: 650, color: colors.inkSoft, paddingInline: "3px", pointerEvents: "none" }
})

const tints = {
  in: styles.in,
  out: styles.out,
  save: styles.save,
  wish: styles.wish,
  celebrate: styles.celebrate,
  ends: styles.ends,
  warning: styles.warning
}

const weekdays = ["S", "M", "T", "W", "T", "F", "S"]

export const WeekdayRow = <M>(h: HtmlBuilder<M>): Html =>
  h.div(
    [...sx(h, styles.weekdays), h.AriaHidden(true)],
    weekdays.map((weekday) => h.span(sx(h, styles.weekday), [weekday]))
  )

export type MonthTotalsLine = { readonly in: string; readonly out: string; readonly saved: string }

export type CalendarMonthProps = {
  readonly name: string
  readonly totals: MonthTotalsLine
  readonly children: ReadonlyArray<Html>
}

export const CalendarMonth = <M>(h: HtmlBuilder<M>, props: CalendarMonthProps): Html =>
  h.section(
    [...sx(h, styles.month), h.AriaLabel(props.name)],
    [
      h.div(sx(h, styles.monthHead), [
        h.h2(sx(h, styles.monthName), [props.name]),
        h.span(sx(h, styles.totals), [
          h.span(sx(h, styles.totalIn), [`In ${props.totals.in}`]),
          ` · Out ${props.totals.out} · To wishes ${props.totals.saved}`
        ])
      ]),
      h.div([...sx(h, styles.grid), h.Role("group"), h.AriaLabel(props.name)], props.children)
    ]
  )

export const BlankCell = <M>(h: HtmlBuilder<M>): Html => h.div(sx(h, styles.cell, styles.blank), [])

export type CellChip = { readonly tone: EventTone; readonly label: string; readonly amount: string }

export type DayCellProps<M> = {
  readonly day: string
  readonly number: number
  readonly label: string
  readonly today: boolean
  readonly past: boolean
  readonly selected: boolean
  readonly roomy: boolean
  readonly onSelect: M
  readonly chips: ReadonlyArray<CellChip>
}

const chip = <M>(h: HtmlBuilder<M>, roomy: boolean, item: CellChip): Html =>
  h.span(sx(h, styles.chip, roomy && styles.chipRoomy, tints[item.tone]), [
    h.span(sx(h, styles.chipLabel, roomy && styles.chipLabelRoomy), [item.label]),
    ...(roomy ? [h.span(sx(h, styles.chipAmount), [item.amount])] : [])
  ])

export const DayCell = <M>(h: HtmlBuilder<M>, props: DayCellProps<M>): Html => {
  const limit = props.roomy ? 4 : 3
  const hidden = props.chips.length - limit

  return h.div(
    [
      ...sx(h, styles.cell, props.roomy && styles.roomy, props.past && styles.past, props.selected && styles.selected),
      h.DataAttribute("day", props.day)
    ],
    [
      h.button(
        [
          ...sx(h, styles.pick, props.today && styles.today),
          h.Type("button"),
          h.AriaLabel(props.label),
          h.AriaPressed(props.selected ? "true" : "false"),
          h.OnClick(props.onSelect)
        ],
        [String(props.number)]
      ),
      ...props.chips.slice(0, limit).map((item) => chip(h, props.roomy, item)),
      ...(hidden > 0 ? [h.span(sx(h, styles.more), [`+${hidden}`])] : [])
    ]
  )
}
