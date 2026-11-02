import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"

const styles = stylex.create({
  scrim: {
    position: "absolute",
    inset: 0,
    zIndex: 30,
    borderWidth: 0,
    padding: 0,
    backgroundColor: "rgba(30, 24, 18, 0.28)"
  },
  sheet: {
    position: "absolute",
    insetInline: 0,
    bottom: 0,
    zIndex: 31,
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    paddingBlock: "16px 20px",
    paddingInline: "16px",
    borderStartStartRadius: "18px",
    borderStartEndRadius: "18px",
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: shape.fontBody,
    boxShadow: "0 -12px 40px rgba(40, 30, 20, 0.22)"
  },
  head: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" },
  titles: { minWidth: 0 },
  title: {
    margin: 0,
    fontFamily: shape.fontDisplay,
    fontSize: "19px",
    fontWeight: shape.displayWeight,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },
  available: { margin: 0, marginTop: "2px", fontSize: "13px", color: colors.inkSoft },
  close: {
    display: "inline-flex",
    padding: "4px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.inkSoft,
    cursor: "pointer"
  },
  amountRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "10px",
    paddingInline: "14px",
    borderRadius: shape.radiusControl,
    backgroundColor: colors.bg
  },
  amountLabel: { fontSize: "13px", color: colors.inkSoft },
  amount: { fontSize: "26px", fontWeight: 700, fontVariantNumeric: "tabular-nums" },
  untouched: { color: colors.inkFaint },
  need: {
    flex: 1,
    minHeight: "40px",
    paddingInline: "14px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: `color-mix(in srgb, ${colors.accent} 14%, transparent)`,
    color: colors.accent,
    fontFamily: shape.fontBody,
    fontSize: "14px",
    fontWeight: 650,
    textAlign: "start",
    cursor: "pointer"
  },
  actions: { display: "flex", flexWrap: "wrap", gap: "8px" },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "34px",
    paddingInline: "14px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: "999px",
    backgroundColor: { default: colors.surface, ":active": colors.railHover },
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  keypad: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" },
  key: {
    height: "48px",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: { default: colors.bg, ":active": colors.railHover },
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "21px",
    fontWeight: 600,
    cursor: "pointer"
  },
  operator: { color: colors.accent },
  done: {
    gridColumn: "span 2",
    height: "48px",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontFamily: shape.fontBody,
    fontSize: "17px",
    fontWeight: 700,
    cursor: "pointer"
  }
})

export type KeypadKey = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "0" | "+" | "-" | "back"

export type AssignSheetProps<M> = {
  readonly name: string
  readonly available: string
  readonly amount: string
  readonly typing: boolean
  readonly need: Option.Option<{ readonly text: string; readonly onPress: M }>
  readonly snooze: Option.Option<{ readonly label: string; readonly onPress: M }>
  readonly onMove: M
  readonly onDetails: M
  readonly onKey: (key: KeypadKey) => M
  readonly onDone: M
  readonly onCancel: M
}

const keyLabels: Readonly<Record<KeypadKey, string>> = {
  "1": "1",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  ".": "Decimal point",
  "0": "0",
  "+": "Add to what's assigned",
  "-": "Take from what's assigned",
  back: "Delete the last digit"
}

const keyFaces: Readonly<Record<KeypadKey, string>> = {
  ...keyLabels,
  ".": ".",
  "+": "+",
  "-": "−",
  back: "⌫"
}

const rows: ReadonlyArray<KeypadKey> = ["7", "8", "9", "-", "4", "5", "6", "+", "1", "2", "3", "back", ".", "0"]

const isOperator = (key: KeypadKey): boolean => key === "+" || key === "-"

const key = <M>(h: HtmlBuilder<M>, props: AssignSheetProps<M>, each: KeypadKey): Html =>
  h.button(
    [
      ...sx(h, styles.key, isOperator(each) && styles.operator),
      h.Type("button"),
      h.AriaLabel(keyLabels[each]),
      h.OnClick(props.onKey(each))
    ],
    [keyFaces[each]]
  )

const chip = <M>(h: HtmlBuilder<M>, label: string, icon: IconName, onPress: M): Html =>
  h.button([...sx(h, styles.chip), h.Type("button"), h.OnClick(onPress)], [Icon(h, { name: icon, size: 15 }), label])

const needRow = <M>(h: HtmlBuilder<M>, props: AssignSheetProps<M>): ReadonlyArray<Html> =>
  Option.match(props.need, {
    onNone: () => [],
    onSome: (need) => [h.button([...sx(h, styles.need), h.Type("button"), h.OnClick(need.onPress)], [need.text])]
  })

export const AssignSheet = <M>(h: HtmlBuilder<M>, props: AssignSheetProps<M>): ReadonlyArray<Html> => [
  h.button([...sx(h, styles.scrim), h.Type("button"), h.AriaLabel("Close"), h.OnClick(props.onCancel)], []),
  h.div(
    [
      ...sx(h, styles.sheet),
      h.Role("dialog"),
      h.AriaModal(true),
      h.AriaLabel(`Assign to ${props.name}`),
      h.OnKeyDownPreventDefault((pressed: string) =>
        pressed === "Escape" ? Option.some(props.onCancel) : Option.none()
      )
    ],
    [
      h.div(sx(h, styles.head), [
        h.div(sx(h, styles.titles), [
          h.h2(sx(h, styles.title), [props.name]),
          h.p(sx(h, styles.available), [`Available ${props.available}`])
        ]),
        h.button(
          [...sx(h, styles.close), h.Type("button"), h.AriaLabel("Cancel"), h.OnClick(props.onCancel)],
          [Icon(h, { name: "x", size: 18 })]
        )
      ]),
      h.div(sx(h, styles.amountRow), [
        h.span(sx(h, styles.amountLabel), ["Assigned"]),
        h.output(
          [...sx(h, styles.amount, !props.typing && styles.untouched), h.AriaLabel("Assigned amount")],
          [props.amount]
        )
      ]),
      ...needRow(h, props),
      h.div(sx(h, styles.actions), [
        chip(h, "Move money", "transfer", props.onMove),
        chip(h, "Details", "dots", props.onDetails),
        ...Option.match(props.snooze, {
          onNone: () => [],
          onSome: (snooze) => [chip(h, snooze.label, "calendar", snooze.onPress)]
        })
      ]),
      h.div(sx(h, styles.keypad), [
        ...rows.map((each) => key(h, props, each)),
        h.button([...sx(h, styles.done), h.Type("button"), h.OnClick(props.onDone)], ["Done"])
      ])
    ]
  )
]
