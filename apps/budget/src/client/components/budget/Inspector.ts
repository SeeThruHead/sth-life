import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"
import { AvailableBadge } from "./AvailableBadge.ts"
import type { BadgeState } from "./AvailableBadge.ts"

const styles = stylex.create({
  inspector: { fontFamily: shape.fontBody, color: colors.ink, fontSize: "13px" },
  head: {
    position: "sticky",
    top: 0,
    zIndex: 1,
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "10px",
    paddingBlock: "14px",
    paddingInline: "16px",
    borderBottom: `1px solid ${colors.line}`,
    backgroundColor: colors.bg
  },
  titles: { flex: 1, minWidth: 0 },
  warningSpace: { paddingInline: "16px", paddingBlockEnd: "14px" },
  warning: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    paddingBlock: "10px",
    paddingInline: "12px",
    borderRadius: "10px",
    backgroundColor: `color-mix(in srgb, ${colors.clay} 12%, transparent)`
  },
  warningText: { flex: 1, margin: 0, fontSize: "13px", color: colors.ink },
  title: { margin: 0, fontFamily: shape.fontDisplay, fontSize: "19px", fontWeight: shape.displayWeight },
  subtitle: {
    margin: 0,
    marginTop: "2px",
    fontSize: "12px",
    color: colors.inkFaint,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },
  close: {
    display: "inline-flex",
    padding: "4px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.inkSoft,
    cursor: "pointer"
  },
  block: { display: "flex", flexDirection: "column", gap: "4px", paddingBlock: "12px", paddingInline: "16px" },
  divider: { height: "1px", backgroundColor: colors.line },
  info: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    paddingInlineEnd: "9px",
    fontVariantNumeric: "tabular-nums"
  },
  infoLabel: { color: colors.inkFaint, fontSize: "12px" },
  infoValue: { fontSize: "12px", fontWeight: 600 },
  negative: { color: colors.clay },
  strong: { fontWeight: 700 },
  totalLine: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "14px",
    fontWeight: 700
  },
  section: { paddingBlock: "10px", paddingInline: "16px" },
  sectionHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  toggle: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.ink,
    font: "inherit",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer"
  },
  sectionBody: { marginTop: "8px" },
  rows: { display: "flex", flexDirection: "column", gap: "2px" },
  row: {
    display: "flex",
    justifyContent: "space-between",
    paddingBlock: "4px",
    paddingInline: "6px",
    marginInline: "-6px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover, ":disabled": "transparent" },
    color: colors.ink,
    font: "inherit",
    fontSize: "12px",
    textAlign: "left",
    cursor: "pointer",
    ":disabled": { opacity: 0.5, cursor: "default" }
  },
  rowLabel: { color: colors.accent },
  rowLabelOff: { color: colors.inkSoft },
  rowAmount: { fontWeight: 600, fontVariantNumeric: "tabular-nums" },
  rowsDivider: { height: "1px", marginBlock: "4px", backgroundColor: colors.line },
  quiet: { margin: 0, fontSize: "12px", color: colors.inkFaint },
  snooze: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlockStart: "8px"
  },
  snoozeNote: { margin: 0, flex: 1, fontSize: "12px", color: colors.inkSoft },
  bar: { height: "7px", borderRadius: "999px", overflow: "hidden", backgroundColor: colors.empty },
  fill: { height: "100%", width: "var(--share)", borderRadius: "999px" },
  good: { backgroundColor: colors.sage },
  warn: { backgroundColor: colors.sand },
  bad: { backgroundColor: colors.clay },
  note: {
    width: "100%",
    minHeight: "64px",
    padding: "8px",
    boxSizing: "border-box",
    borderRadius: "10px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    resize: "vertical"
  },
  heading: { margin: 0, marginBottom: "6px", fontSize: "14px", fontWeight: 700 }
})

export type ActionRow<M> = { readonly label: string; readonly amount: string; readonly onPress: Option.Option<M> }

export type Totals = {
  readonly labels: readonly [string, string, string]
  readonly assigned: string
  readonly activity: string
  readonly activityNegative: boolean
  readonly available: { readonly state: BadgeState; readonly amount: string }
}

export type Section<M> = { readonly open: boolean; readonly toggle: M }

export type Snoozing<M> = { readonly note: string; readonly label: string; readonly onPress: M }

export type TargetBody =
  | { readonly _tag: "None" }
  | {
      readonly _tag: "Shown"
      readonly label: string
      readonly amount: string
      readonly progress: number
      readonly tone: "good" | "warn" | "bad"
      readonly funded: string
      readonly stillNeeded: Option.Option<string>
    }
  | { readonly _tag: "Editing"; readonly editor: Html }

export type InspectorProps<M> =
  | {
      readonly _tag: "Summary"
      readonly totals: Totals
      readonly auto: Section<M>
      readonly autoRows: ReadonlyArray<ActionRow<M>>
      readonly actions: ReadonlyArray<ActionRow<M>>
    }
  | {
      readonly _tag: "Selection"
      readonly title: string
      readonly subtitle: string
      readonly onClose: M
      readonly totals: Totals
      readonly overspent: Option.Option<{ readonly text: string; readonly onCover: M }>
      readonly target: Option.Option<{
        readonly section: Section<M>
        readonly action: Option.Option<{ readonly label: string; readonly onPress: M }>
        readonly body: TargetBody
        readonly snooze: Option.Option<Snoozing<M>>
      }>
      readonly auto: Section<M>
      readonly autoRows: ReadonlyArray<ActionRow<M>>
      readonly resets: ReadonlyArray<ActionRow<M>>
      readonly notes: Option.Option<{
        readonly section: Section<M>
        readonly text: string
        readonly onInput: (text: string) => M
        readonly onLeave: M
      }>
    }

const info = <M>(h: HtmlBuilder<M>, label: string, value: string, negative = false, strong = false): Html =>
  h.div(sx(h, styles.info), [
    h.span(sx(h, styles.infoLabel), [label]),
    h.span(sx(h, styles.infoValue, negative && styles.negative, strong && styles.strong), [value])
  ])

const totals = <M>(h: HtmlBuilder<M>, shown: Totals): Html =>
  h.div(sx(h, styles.block), [
    info(h, shown.labels[0], shown.assigned),
    info(h, shown.labels[1], shown.activity, shown.activityNegative),
    h.div(sx(h, styles.totalLine), [h.span([], [shown.labels[2]]), AvailableBadge(h, shown.available)])
  ])

const divider = <M>(h: HtmlBuilder<M>): Html => h.div(sx(h, styles.divider), [])

const section = <M>(
  h: HtmlBuilder<M>,
  title: string,
  icon: IconName,
  state: Section<M>,
  action: ReadonlyArray<Html>,
  body: ReadonlyArray<Html>
): Html =>
  h.div(sx(h, styles.section), [
    h.div(sx(h, styles.sectionHead), [
      h.button(
        [
          ...sx(h, styles.toggle),
          h.Type("button"),
          h.AriaExpanded(state.open),
          h.DataAttribute("pane-item", ""),
          h.OnClick(state.toggle)
        ],
        [
          Icon(h, { name: state.open ? "chevronDown" : "chevronRight", size: 14 }),
          Icon(h, { name: icon, size: 16 }),
          title
        ]
      ),
      ...action
    ]),
    ...(state.open ? [h.div(sx(h, styles.sectionBody), body)] : [])
  ])

const actionRow = <M>(h: HtmlBuilder<M>, row: ActionRow<M>): Html =>
  h.button(
    [
      ...sx(h, styles.row),
      h.Type("button"),
      h.DataAttribute("pane-item", ""),
      ...Option.match(row.onPress, { onNone: () => [h.Disabled(true)], onSome: (message) => [h.OnClick(message)] })
    ],
    [
      h.span(sx(h, styles.rowLabel, Option.isNone(row.onPress) && styles.rowLabelOff), [row.label]),
      h.span(sx(h, styles.rowAmount), [row.amount])
    ]
  )

const rows = <M>(h: HtmlBuilder<M>, entries: ReadonlyArray<ActionRow<M>>): ReadonlyArray<Html> =>
  entries.map((row) => actionRow(h, row))

const targetBody = <M>(h: HtmlBuilder<M>, body: TargetBody): ReadonlyArray<Html> => {
  switch (body._tag) {
    case "None":
      return [h.p(sx(h, styles.quiet), ["No target set."])]
    case "Editing":
      return [body.editor]
    case "Shown":
      return [
        h.div(sx(h, styles.rows), [
          info(h, body.label, body.amount),
          h.div(
            [...sx(h, styles.bar), h.Role("img"), h.AriaLabel(`${Math.round(body.progress * 100)}% funded`)],
            [h.div(sxv(h, { "--share": `${body.progress * 100}%` }, styles.fill, styles[body.tone]), [])]
          ),
          info(h, "Funded", body.funded),
          ...Option.match(body.stillNeeded, {
            onNone: () => [],
            onSome: (needed) => [info(h, "Still Needed", needed, true, true)]
          })
        ])
      ]
  }
}

const summary = <M>(h: HtmlBuilder<M>, props: Extract<InspectorProps<M>, { readonly _tag: "Summary" }>): Html =>
  h.div(
    [...sx(h, styles.inspector), h.DataAttribute("pane", "inspector")],
    [
      h.div(sx(h, styles.head), [h.h2(sx(h, styles.title), ["Monthly Summary"])]),
      totals(h, props.totals),
      divider(h),
      section(h, "Auto-Assign", "bolt", props.auto, [], [h.div(sx(h, styles.rows), rows(h, props.autoRows))]),
      divider(h),
      h.div(sx(h, styles.section), [
        h.h3(sx(h, styles.heading), ["Actions"]),
        h.div(sx(h, styles.rows), rows(h, props.actions))
      ])
    ]
  )

const selection = <M>(h: HtmlBuilder<M>, props: Extract<InspectorProps<M>, { readonly _tag: "Selection" }>): Html =>
  h.div(
    [...sx(h, styles.inspector), h.DataAttribute("pane", "inspector")],
    [
      h.div(sx(h, styles.head), [
        h.div(sx(h, styles.titles), [
          h.h2(sx(h, styles.title), [props.title]),
          h.p(sx(h, styles.subtitle), [props.subtitle])
        ]),
        h.button(
          [...sx(h, styles.close), h.Type("button"), h.AriaLabel("Close inspector"), h.OnClick(props.onClose)],
          [Icon(h, { name: "x", size: 18 })]
        )
      ]),
      totals(h, props.totals),
      ...Option.match(props.overspent, {
        onNone: () => [],
        onSome: (over) => [
          h.div(sx(h, styles.warningSpace), [
            h.div(
              [...sx(h, styles.warning), h.Role("alert")],
              [
                h.p(sx(h, styles.warningText), [over.text]),
                SmallButton(h, { label: "Cover", tone: "primary", onPress: over.onCover })
              ]
            )
          ])
        ]
      }),
      divider(h),
      ...Option.match(props.target, {
        onNone: () => [],
        onSome: (target) => [
          section(
            h,
            "Target",
            "targetArrow",
            target.section,
            Option.match(target.action, {
              onNone: () => [],
              onSome: (action) => [SmallButton(h, { label: action.label, tone: "link", onPress: action.onPress })]
            }),
            [
              ...targetBody(h, target.body),
              ...Option.match(target.snooze, {
                onNone: () => [],
                onSome: (snooze) => [
                  h.div(sx(h, styles.snooze), [
                    h.p(sx(h, styles.snoozeNote), [snooze.note]),
                    SmallButton(h, { label: snooze.label, tone: "link", onPress: snooze.onPress })
                  ])
                ]
              })
            ]
          ),
          divider(h)
        ]
      }),
      section(
        h,
        "Auto-Assign",
        "bolt",
        props.auto,
        [],
        [
          h.div(sx(h, styles.rows), [
            ...rows(h, props.autoRows),
            h.div(sx(h, styles.rowsDivider), []),
            ...rows(h, props.resets)
          ])
        ]
      ),
      ...Option.match(props.notes, {
        onNone: () => [],
        onSome: (notes) => [
          divider(h),
          section(
            h,
            "Notes",
            "notes",
            notes.section,
            [],
            [
              h.textarea([
                ...sx(h, styles.note),
                h.AriaLabel("Note"),
                h.Placeholder("Enter a note..."),
                h.Value(notes.text),
                h.OnInput(notes.onInput),
                h.OnBlur(notes.onLeave)
              ])
            ]
          )
        ]
      })
    ]
  )

export const Inspector = <M>(h: HtmlBuilder<M>, props: InspectorProps<M>): Html =>
  props._tag === "Summary" ? summary(h, props) : selection(h, props)
