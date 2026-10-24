import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"
import { toneStyles } from "./Days.ts"
import type { EventTone } from "./Days.ts"

const styles = stylex.create({
  nav: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" },
  title: { fontFamily: shape.fontDisplay, fontSize: "20px", fontWeight: shape.displayWeight, margin: 0 },
  step: {
    appearance: "none",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    borderRadius: shape.radiusControl,
    width: "36px",
    height: "36px",
    fontSize: "18px",
    cursor: "pointer"
  },
  grid: { display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "4px" },
  weekday: { fontSize: "12px", fontWeight: 700, color: colors.inkSoft, textAlign: "center", paddingBottom: "4px" },
  cell: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: "3px",
    minHeight: "64px",
    padding: "6px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: "10px",
    backgroundColor: colors.surface,
    color: colors.ink,
    minWidth: 0
  },
  pick: {
    appearance: "none",
    alignSelf: "flex-start",
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
    "::after": { content: '""', position: "absolute", inset: 0, borderRadius: "10px" }
  },
  roomy: { minHeight: "96px" },
  outside: { opacity: 0.45 },
  today: { borderColor: colors.accent, borderWidth: "2px" },
  selected: { backgroundColor: colors.empty },
  dots: { display: "flex", flexWrap: "wrap", gap: "3px" },
  dot: { width: "7px", height: "7px", borderRadius: "999px", flexShrink: 0 },
  chipLabel: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
  chipAmount: { flexShrink: 0, fontVariantNumeric: "tabular-nums", color: colors.inkSoft },
  chip: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "11px",
    lineHeight: 1.25,
    minWidth: 0,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis"
  },
  more: { fontSize: "11px", color: colors.inkSoft }
})

export type MonthNavProps<M> = {
  readonly name: string
  readonly onPrevious: M
  readonly onNext: M
}

export const MonthNav = <M>(h: HtmlBuilder<M>, props: MonthNavProps<M>): Html =>
  h.div(sx(h, styles.nav), [
    h.button(
      [...sx(h, styles.step), h.Type("button"), h.AriaLabel("Previous month"), h.OnClick(props.onPrevious)],
      ["‹"]
    ),
    h.h2(sx(h, styles.title), [props.name]),
    h.button([...sx(h, styles.step), h.Type("button"), h.AriaLabel("Next month"), h.OnClick(props.onNext)], ["›"])
  ])

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export type CalendarGridProps = { readonly label: string; readonly children: ReadonlyArray<Html> }

export const CalendarGrid = <M>(h: HtmlBuilder<M>, props: CalendarGridProps): Html =>
  h.div(
    [...sx(h, styles.grid), h.Role("group"), h.AriaLabel(props.label)],
    [...weekdays.map((weekday) => h.div([...sx(h, styles.weekday), h.AriaHidden(true)], [weekday])), ...props.children]
  )

export type CalendarCellProps<M> = {
  readonly number: number
  readonly label: string
  readonly inMonth: boolean
  readonly today: boolean
  readonly selected: boolean
  readonly roomy: boolean
  readonly onSelect: M
  readonly children: ReadonlyArray<Html>
}

export const CalendarCell = <M>(h: HtmlBuilder<M>, props: CalendarCellProps<M>): Html =>
  h.div(
    sx(
      h,
      styles.cell,
      props.roomy && styles.roomy,
      !props.inMonth && styles.outside,
      props.today && styles.today,
      props.selected && styles.selected
    ),
    [
      h.button(
        [
          ...sx(h, styles.pick),
          h.Type("button"),
          h.AriaLabel(props.label),
          h.AriaPressed(props.selected ? "true" : "false"),
          h.OnClick(props.onSelect)
        ],
        [String(props.number)]
      ),
      ...props.children
    ]
  )

export type CellEventsProps = {
  readonly roomy: boolean
  readonly amounts: boolean
  readonly events: ReadonlyArray<{ readonly tone: EventTone; readonly label: string; readonly amount: string }>
}

const shownChips = 3

export const CellEvents = <M>(h: HtmlBuilder<M>, props: CellEventsProps): ReadonlyArray<Html> => {
  if (!props.roomy)
    return [
      h.span(
        [...sx(h, styles.dots), h.AriaHidden(true)],
        props.events.map((event) => h.span(sx(h, styles.dot, toneStyles[event.tone]), []))
      )
    ]
  const hidden = props.events.length - shownChips

  return [
    ...props.events
      .slice(0, shownChips)
      .map((event) =>
        h.span(sx(h, styles.chip), [
          h.span(sx(h, styles.dot, toneStyles[event.tone]), []),
          h.span(sx(h, styles.chipLabel), [event.label]),
          ...(props.amounts ? [h.span(sx(h, styles.chipAmount), [event.amount])] : [])
        ])
      ),
    ...(hidden > 0 ? [h.span(sx(h, styles.more), [`+${hidden} more`])] : [])
  ]
}
