import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Popover } from "../controls/Popover.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  header: {
    display: "flex",
    alignItems: "center",
    gap: "24px",
    flexWrap: "wrap",
    paddingBlock: "12px",
    paddingInline: "20px",
    fontFamily: shape.fontBody,
    color: colors.ink
  },
  months: { display: "flex", alignItems: "center", gap: "8px" },
  step: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "26px",
    height: "26px",
    padding: 0,
    borderRadius: "999px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: { default: colors.surface, ":hover": colors.railHover },
    color: colors.inkSoft,
    cursor: "pointer"
  },
  title: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "4px",
    minWidth: "170px",
    margin: 0,
    fontFamily: shape.fontDisplay,
    fontSize: "22px",
    fontWeight: shape.displayWeight,
    whiteSpace: "nowrap"
  },
  caret: { color: colors.inkFaint },
  pill: { display: "inline-flex", alignItems: "stretch", borderRadius: shape.radiusRow, color: "#FFFFFF" },
  positive: { backgroundColor: colors.sage },
  negative: { backgroundColor: colors.clay },
  ready: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    paddingBlock: "6px",
    paddingInline: "16px",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    cursor: "pointer",
    textAlign: "left"
  },
  readyAmount: { fontSize: "20px", fontWeight: 750, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" },
  readyLabel: { fontSize: "12px", lineHeight: 1.3, opacity: 0.88 },
  assign: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    height: "100%",
    paddingInline: "14px",
    borderWidth: 0,
    borderLeft: "1px solid rgba(255, 255, 255, 0.3)",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer"
  },
  breakdownTitle: { margin: 0, marginBottom: "14px", fontSize: "18px", fontWeight: 750 },
  sum: { display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px", fontSize: "14px", fontWeight: 650 },
  sign: { width: "20px", textAlign: "center", fontWeight: 750 },
  plus: { color: colors.sage },
  minus: { color: colors.clay, marginTop: "10px" },
  line: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    paddingLeft: "24px",
    marginBottom: "2px",
    fontSize: "12px",
    fontVariantNumeric: "tabular-nums"
  },
  lineLabel: { color: colors.inkSoft },
  total: { marginTop: "14px", paddingTop: "10px", borderTop: `1px solid ${colors.line}` },
  totalLine: { display: "flex", justifyContent: "space-between", fontWeight: 750 },
  totalPositive: { color: colors.sage },
  totalNegative: { color: colors.clay },
  hint: { margin: 0, marginTop: "4px", fontSize: "12px", color: colors.inkFaint },
  menu: { display: "flex", flexDirection: "column", gap: "10px" },
  options: { display: "flex", flexDirection: "column", gap: "2px" },
  option: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "5px",
    paddingInline: "8px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover, ":disabled": "transparent" },
    color: colors.ink,
    font: "inherit",
    fontSize: "13px",
    cursor: "pointer",
    ":disabled": { opacity: 0.5, cursor: "default" }
  },
  optionLabel: { color: colors.accent },
  optionAmount: { fontWeight: 600, fontVariantNumeric: "tabular-nums" },
  divider: { height: "1px", marginBlock: "4px", backgroundColor: colors.line },
  soon: { margin: 0, fontSize: "12px", color: colors.inkFaint, fontStyle: "italic" }
})

export type Breakdown = {
  readonly added: string
  readonly leftover: string
  readonly inflows: string
  readonly inflowsLabel: string
  readonly taken: string
  readonly assigned: string
  readonly assignedLabel: string
  readonly total: string
  readonly positive: boolean
}

export type AssignOption<M> = {
  readonly label: string
  readonly amount: string
  readonly onPress: Option.Option<M>
}

export type AssignMenu<M> = {
  readonly tab: "auto" | "manually"
  readonly auto: ReadonlyArray<AssignOption<M>>
  readonly resets: ReadonlyArray<AssignOption<M>>
}

export type MonthHeaderMessages<M> = {
  readonly previous: M
  readonly next: M
  readonly toggleBreakdown: M
  readonly toggleAssign: M
  readonly chooseTab: (tab: "auto" | "manually") => M
  readonly close: M
  readonly stay: M
  readonly place: MountAction<M>
}

export type MonthHeaderProps<M> = {
  readonly look: Look
  readonly month: string
  readonly ready: string
  readonly negative: boolean
  readonly breakdown: Option.Option<Breakdown>
  readonly assign: Option.Option<AssignMenu<M>>
  readonly messages: MonthHeaderMessages<M>
}

const step = <M>(h: HtmlBuilder<M>, label: string, icon: "chevronLeft" | "chevronRight", onPress: M): Html =>
  h.button(
    [...sx(h, styles.step), h.Type("button"), h.AriaLabel(label), h.OnClick(onPress)],
    [Icon(h, { name: icon, size: 16 })]
  )

const line = <M>(h: HtmlBuilder<M>, label: string, value: string): Html =>
  h.div(sx(h, styles.line), [h.span(sx(h, styles.lineLabel), [label]), h.span([], [value])])

const breakdownView = <M>(h: HtmlBuilder<M>, breakdown: Breakdown): ReadonlyArray<Html> => [
  h.h3(sx(h, styles.breakdownTitle), ["Ready to Assign Breakdown"]),
  h.div(sx(h, styles.sum, styles.plus), [h.span(sx(h, styles.sign), ["+"]), breakdown.added]),
  line(h, "Ready to Assign left over from last month", breakdown.leftover),
  line(h, breakdown.inflowsLabel, breakdown.inflows),
  h.div(sx(h, styles.sum, styles.minus), [h.span(sx(h, styles.sign), ["−"]), breakdown.taken]),
  line(h, breakdown.assignedLabel, breakdown.assigned),
  h.div(sx(h, styles.total), [
    h.div(sx(h, styles.totalLine), [
      h.span([], ["Total Ready to Assign"]),
      h.span(sx(h, breakdown.positive ? styles.totalPositive : styles.totalNegative), [`= ${breakdown.total}`])
    ]),
    h.p(sx(h, styles.hint), ["Give these dollars a job by assigning them to categories!"])
  ])
]

const option = <M>(h: HtmlBuilder<M>, entry: AssignOption<M>): Html =>
  h.button(
    [
      ...sx(h, styles.option),
      h.Type("button"),
      ...Option.match(entry.onPress, { onNone: () => [h.Disabled(true)], onSome: (message) => [h.OnClick(message)] })
    ],
    [h.span(sx(h, styles.optionLabel), [entry.label]), h.span(sx(h, styles.optionAmount), [entry.amount])]
  )

const menuView = <M>(h: HtmlBuilder<M>, props: MonthHeaderProps<M>, menu: AssignMenu<M>): ReadonlyArray<Html> => [
  h.div(sx(h, styles.menu), [
    Segmented(h, {
      look: props.look,
      label: "Assign",
      wide: true,
      options: [
        { value: "auto", label: "⚡ Auto" },
        { value: "manually", label: "Manually" }
      ],
      selected: menu.tab,
      onChoose: props.messages.chooseTab
    }),
    menu.tab === "auto"
      ? h.div(sx(h, styles.options), [
          ...menu.auto.map((entry) => option(h, entry)),
          h.div(sx(h, styles.divider), []),
          ...menu.resets.map((entry) => option(h, entry))
        ])
      : h.p(sx(h, styles.soon), ["Coming soon"])
  ])
]

export const MonthHeader = <M>(h: HtmlBuilder<M>, props: MonthHeaderProps<M>): Html =>
  h.div(sx(h, styles.header), [
    h.div(sx(h, styles.months), [
      step(h, "Previous month", "chevronLeft", props.messages.previous),
      h.h2(sx(h, styles.title), [
        props.month,
        h.span(sx(h, styles.caret), [Icon(h, { name: "chevronDown", size: 14 })])
      ]),
      step(h, "Next month", "chevronRight", props.messages.next)
    ]),
    h.div(sx(h, styles.pill, props.negative ? styles.negative : styles.positive), [
      Popover(h, {
        label: "Ready to Assign Breakdown",
        open: Option.isSome(props.breakdown),
        width: 380,
        onClose: props.messages.close,
        stay: props.messages.stay,
        place: props.messages.place,
        target: h.button(
          [...sx(h, styles.ready), h.Type("button"), h.OnClick(props.messages.toggleBreakdown)],
          [h.span(sx(h, styles.readyAmount), [props.ready]), " ", h.span(sx(h, styles.readyLabel), ["Ready to Assign"])]
        ),
        children: Option.match(props.breakdown, {
          onNone: () => [],
          onSome: (breakdown) => breakdownView(h, breakdown)
        })
      }),
      Popover(h, {
        label: "Assign",
        open: Option.isSome(props.assign),
        align: "end",
        width: 300,
        onClose: props.messages.close,
        stay: props.messages.stay,
        place: props.messages.place,
        target: h.button(
          [
            ...sx(h, styles.assign),
            h.Type("button"),
            h.AriaExpanded(Option.isSome(props.assign)),
            h.OnClick(props.messages.toggleAssign)
          ],
          ["Assign", Icon(h, { name: "chevronDown", size: 12 })]
        ),
        children: Option.match(props.assign, { onNone: () => [], onSome: (menu) => menuView(h, props, menu) })
      })
    ])
  ])
