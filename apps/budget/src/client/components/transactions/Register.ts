import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import * as Form from "@sth-life/framework/Form.ts"
import { selectLook } from "@sth-life/framework/client/components/controls/Select.ts"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Checkbox } from "../controls/Checkbox.ts"
import type { Checked } from "../controls/Checkbox.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"
import { CategoryPicker } from "./CategoryPicker.ts"
import type { PickerGroup } from "./CategoryPicker.ts"

const columns = "40px 26px 132px minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(0, 1.5fr) 112px 112px 40px"
const warningColumns = "40px 26px 26px 132px minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(0, 1.5fr) 112px 112px 40px"

export const flagColors = {
  red: "#E5534B",
  orange: "#E8873A",
  yellow: "#D9B23B",
  green: "#57A55A",
  blue: "#4A86C9",
  purple: "#8B6BC4"
} as const

export type FlagColor = keyof typeof flagColors

const styles = stylex.create({
  register: {
    flex: 1,
    minHeight: 0,
    overflow: "auto",
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "14px",
    fontVariantNumeric: "tabular-nums",
    outline: "none"
  },
  grid: { display: "grid", gridTemplateColumns: "var(--columns)", alignItems: "center" },
  head: {
    position: "sticky",
    top: 0,
    zIndex: 2,
    minHeight: "36px",
    backgroundColor: colors.empty,
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  row: {
    minHeight: "36px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    cursor: "pointer",
    userSelect: "none",
    backgroundColor: {
      default: colors.surface,
      ":hover": `color-mix(in srgb, ${colors.accent} 5%, ${colors.surface})`
    },
    outline: "none"
  },
  selected: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.accent} 13%, ${colors.surface})`,
      ":hover": `color-mix(in srgb, ${colors.accent} 16%, ${colors.surface})`
    }
  },
  cell: { paddingInline: "6px", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  center: { display: "flex", justifyContent: "center" },
  right: { textAlign: "right" },
  muted: { color: colors.inkSoft },
  memo: { fontSize: "12px", color: colors.inkFaint },
  outflow: { color: colors.clay, fontWeight: 600 },
  inflow: { color: colors.sage, fontWeight: 600 },
  warning: { color: colors.sand, display: "flex", justifyContent: "center" },
  needsLabel: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  needs: {
    display: "inline-flex",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    alignItems: "center",
    gap: "4px",
    paddingBlock: "2px",
    paddingInline: "8px",
    borderRadius: "999px",
    backgroundColor: `color-mix(in srgb, ${colors.sand} 24%, transparent)`,
    color: colors.sand,
    fontSize: "13px",
    fontWeight: 650
  },
  flag: { display: "flex", justifyContent: "center", color: "var(--flag)" },
  clear: {
    display: "inline-flex",
    padding: "2px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: "transparent",
    cursor: "pointer"
  },
  cleared: { color: colors.sage },
  uncleared: { color: colors.inkFaint },
  reconciled: { color: colors.sage },
  editing: { backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`, paddingBlock: "4px" },
  actionsCell: { display: "contents" },
  pickers: { display: "flex", flexWrap: "wrap", gap: "8px", marginInlineEnd: "auto" },
  split: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    paddingBlock: "4px 8px",
    backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`
  },
  splitLine: { minHeight: "36px" },
  shareRow: { minHeight: "30px", fontSize: "13px", color: colors.inkSoft, boxShadow: `inset 0 -1px 0 ${colors.line}` },
  groupName: { color: colors.inkFaint },
  categoryLine: { display: "flex", alignItems: "center", gap: "4px" },
  splitToggle: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: "20px",
    height: "20px",
    padding: 0,
    borderWidth: 0,
    borderRadius: "6px",
    backgroundColor: { default: "transparent", ":hover": colors.empty },
    color: colors.inkSoft,
    cursor: "pointer"
  },
  shareName: { color: colors.inkSoft, paddingInlineStart: "14px" },
  chips: { gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: "6px", paddingInline: "6px" },
  chip: {
    display: "inline-flex",
    alignItems: "baseline",
    gap: "8px",
    maxWidth: "100%",
    paddingBlock: "3px",
    paddingInline: "10px",
    borderRadius: shape.radiusControl,
    backgroundColor: colors.empty,
    fontSize: "13px",
    color: colors.ink
  },
  chipName: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  chipAmount: { color: colors.inkSoft, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },

  splitFootRow: { minHeight: "34px" },
  spanTwo: { gridColumn: "span 2" },
  splitPage: {
    position: "fixed",
    inset: 0,
    zIndex: 40,
    display: "flex",
    flexDirection: "column",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody
  },
  splitHead: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "16px 12px",
    paddingInline: "16px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`
  },
  splitTitle: { margin: 0, fontFamily: shape.fontDisplay, fontSize: "20px", fontWeight: shape.displayWeight },
  summaryTotal: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: colors.inkSoft,
    fontVariantNumeric: "tabular-nums"
  },
  splitBody: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
    backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`
  },
  splitCaption: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    paddingBlock: "8px",
    paddingInline: "10px"
  },
  phoneLine: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 28px",
    alignItems: "center",
    gap: "8px",
    paddingBlock: "10px",
    paddingInline: "10px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`
  },
  splitError: { whiteSpace: "normal", paddingInline: "10px" },
  splitSummaryRow: {
    backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    paddingBlock: "6px",
    paddingInline: "10px"
  },
  removeLine: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: { default: "transparent", ":hover": colors.empty },
    color: colors.inkSoft,
    cursor: "pointer"
  },
  splitLeft: { fontSize: "13px", color: colors.inkSoft, fontVariantNumeric: "tabular-nums" },
  editorError: { flexBasis: "100%", margin: 0, fontSize: "13px", fontWeight: 600, color: colors.clay },
  buttons: { display: "flex", alignItems: "center", gap: "6px", marginInlineStart: "auto" },
  picker: { width: "auto" },
  scheduledHead: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    minHeight: "30px",
    paddingInline: "12px",
    backgroundColor: colors.bg,
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkSoft
  },
  scheduledRow: {
    minHeight: "36px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    backgroundColor: `color-mix(in srgb, ${colors.sky} 6%, ${colors.surface})`,
    color: colors.inkSoft
  },
  repeatNote: { fontSize: "12px", color: colors.inkFaint },
  enter: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "4px",
    height: "28px",
    minWidth: "28px",
    paddingInline: "6px",
    borderRadius: shape.radiusControl,
    borderWidth: 0,
    backgroundColor: { default: "transparent", ":hover": colors.empty },
    color: colors.accent,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "6px",
    paddingBlock: "6px",
    paddingInline: "10px",
    backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`,
    borderBottom: `2px solid ${colors.accent}`
  },
  input: {
    width: "100%",
    height: "30px",
    paddingInline: "8px",
    boxSizing: "border-box",
    borderRadius: "8px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    ":focus-visible": { outline: "none", borderColor: colors.accent }
  },
  invalid: { borderColor: colors.clay },
  openCell: { overflow: "visible" },
  money: { textAlign: "right", fontVariantNumeric: "tabular-nums" },
  hidden: {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap"
  },
  empty: { padding: "40px", textAlign: "center", color: colors.inkSoft, fontSize: "14px" },
  compactRow: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    rowGap: "2px",
    columnGap: "8px",
    paddingBlock: "8px",
    paddingInline: "10px"
  },
  payeeLine: { display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 },
  payeeText: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  metaLine: { display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: colors.inkSoft },
  compactEditor: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
    paddingBlock: "10px",
    paddingInline: "10px",
    backgroundColor: `color-mix(in srgb, ${colors.accent} 8%, ${colors.surface})`
  },
  wide: { gridColumn: "1 / -1" }
})

export type CategoryCell =
  | { readonly _tag: "Name"; readonly text: string; readonly group: string | null }
  | { readonly _tag: "Needs" }
  | { readonly _tag: "Transfer" }

export type RowView = {
  readonly id: string
  readonly selected: boolean
  readonly flag: FlagColor | null
  readonly needsCategory: boolean
  readonly date: string
  readonly payee: string
  readonly category: CategoryCell
  readonly memo: string
  readonly outflow: string
  readonly inflow: string
  readonly cleared: "uncleared" | "cleared" | "reconciled"
  readonly splits: ReadonlyArray<SplitShareView>
  readonly splitOpen: boolean
}

export type SplitShareView = {
  readonly category: string
  readonly group: string | null
  readonly memo: string
  readonly outflow: string
  readonly inflow: string
}

export type CategoryOptions = ReadonlyArray<{
  readonly group: string
  readonly items: ReadonlyArray<{ readonly value: string; readonly label: string }>
}>

export type EditorView = {
  readonly saving: boolean
  readonly date: Form.Text
  readonly payee: string
  readonly payees: ReadonlyArray<string>
  readonly category: string
  readonly categoryShown: string
  readonly picking: { readonly line: number | null; readonly query: string } | null
  readonly pickerGroups: ReadonlyArray<PickerGroup>
  readonly linePickerGroups: ReadonlyArray<PickerGroup>
  readonly memo: string
  readonly outflow: string
  readonly inflow: string
  readonly outflowPlaceholder: string
  readonly inflowPlaceholder: string
  readonly adding: boolean
  readonly flag: string
  readonly repeat: string
  readonly repeats: ReadonlyArray<readonly [string, string]>
  readonly splitting: boolean
  readonly splitOpen: boolean
  readonly inflowSplit: boolean
  readonly shares: ReadonlyArray<SplitShareView>
  readonly total: string
  readonly lines: ReadonlyArray<SplitLineView>
  readonly left: string
  readonly splitError: string | null
}

export type SplitLineView = {
  readonly category: string
  readonly shown: string
  readonly memo: string
  readonly outflow: string
  readonly inflow: string
}

export type ScheduledView = {
  readonly id: string
  readonly date: string
  readonly payee: string
  readonly category: string
  readonly memo: string
  readonly outflow: string
  readonly inflow: string
  readonly repeat: string
}

export type Line =
  | { readonly _tag: "Row"; readonly row: RowView }
  | { readonly _tag: "Editing"; readonly id: string; readonly selected: boolean; readonly editor: EditorView }

export type RegisterMessages<M> = {
  readonly clickRow: (id: string) => M
  readonly toggleSplit: (id: string) => M
  readonly checkRow: (id: string) => M
  readonly checkAll: M
  readonly holdKey: (key: "shift" | "toggle", held: boolean) => M
  readonly openMenu: (id: string, x: number, y: number) => M
  readonly toggleCleared: (id: string) => M
  readonly enter: (id: string) => M
  readonly escape: M
  readonly stay: M
  readonly editor: {
    readonly date: (text: string) => M
    readonly payee: (text: string) => M
    readonly category: (key: string) => M
    readonly memo: (text: string) => M
    readonly outflow: (text: string) => M
    readonly inflow: (text: string) => M
    readonly save: M
    readonly saveAnother: M
    readonly remove: M
    readonly flag: (value: string) => M
    readonly repeat: (value: string) => M
    readonly lineCategory: (index: number, key: string) => M
    readonly lineMemo: (index: number, text: string) => M
    readonly lineOutflow: (index: number, text: string) => M
    readonly lineInflow: (index: number, text: string) => M
    readonly addLine: M
    readonly openSplit: M
    readonly closeSplit: M
    readonly removeLine: (index: number) => M
    readonly openPicker: (line: number | null) => M
    readonly closePicker: M
    readonly search: (text: string) => M
    readonly chooseFirst: (orClose: boolean) => M
    readonly cancel: M
    readonly focus: MountAction<M>
  }
}

export type RegisterProps<M> = {
  readonly checked: Checked
  readonly warnings: boolean
  readonly adding: Option.Option<EditorView>
  readonly lines: ReadonlyArray<Line>
  readonly scheduled: ReadonlyArray<ScheduledView>
  readonly compact: boolean
  readonly messages: RegisterMessages<M>
}

const gridOf = <M>(h: HtmlBuilder<M>, warnings: boolean, ...extra: ReadonlyArray<stylex.StyleXStyles | false>) =>
  sxv(h, { "--columns": warnings ? warningColumns : columns }, styles.grid, ...extra)

const headCell = <M>(h: HtmlBuilder<M>, text: string, right = false): Html =>
  h.div([...sx(h, styles.cell, right && styles.right), h.Role("columnheader")], [text])

const header = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>): Html =>
  h.div(
    [...gridOf(h, props.warnings, styles.head), h.Role("row")],
    [
      h.div(
        [...sx(h, styles.center), h.Role("columnheader")],
        [Checkbox(h, { label: "Select all transactions", checked: props.checked, onToggle: props.messages.checkAll })]
      ),
      ...(props.warnings
        ? [h.div([h.Role("columnheader")], [h.span(sx(h, styles.hidden), ["Needs a category"])])]
        : []),
      h.div([h.Role("columnheader")], [h.span(sx(h, styles.hidden), ["Flag"])]),
      headCell(h, "Date"),
      headCell(h, "Payee"),
      headCell(h, "Category"),
      headCell(h, "Memo"),
      headCell(h, "Outflow", true),
      headCell(h, "Inflow", true),
      h.div([h.Role("columnheader")], [h.span(sx(h, styles.hidden), ["Cleared"])])
    ]
  )

const categoryCell = <M>(h: HtmlBuilder<M>, category: CategoryCell): Html => {
  switch (category._tag) {
    case "Needs":
      return h.span(sx(h, styles.needs), [
        Icon(h, { name: "alertTriangle", size: 14 }),
        h.span(sx(h, styles.needsLabel), ["Needs a Category"])
      ])
    case "Transfer":
      return h.span(sx(h, styles.muted), ["Transfer"])
    case "Name":
      return h.span(sx(h, styles.muted), [category.text])
  }
}

const groupedCell = <M>(h: HtmlBuilder<M>, category: CategoryCell): Html =>
  category._tag === "Name" && category.group !== null
    ? h.span(sx(h, styles.muted), [h.span(sx(h, styles.groupName), [`${category.group}: `]), category.text])
    : categoryCell(h, category)

const splitToggle = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: RowView): ReadonlyArray<Html> =>
  view.splits.length === 0
    ? []
    : [
        h.button(
          [
            ...sx(h, styles.splitToggle),
            h.Type("button"),
            h.AriaLabel(view.splitOpen ? "Hide the split lines" : "Show the split lines"),
            h.AriaExpanded(view.splitOpen),
            h.OnClick(props.messages.toggleSplit(view.id), { propagation: "Stop" })
          ],
          [Icon(h, { name: view.splitOpen ? "chevronDown" : "chevronRight", size: 14 })]
        )
      ]

const clearedLooks = {
  uncleared: { label: "Uncleared", icon: "circle" },
  cleared: { label: "Cleared", icon: "circleCheck" },
  reconciled: { label: "Reconciled", icon: "lock" }
} as const

const clearedIcon = <M>(h: HtmlBuilder<M>, row: RowView, onPress: M): Html =>
  h.button(
    [
      ...sx(h, styles.clear, styles[row.cleared]),
      h.Type("button"),
      h.AriaLabel(clearedLooks[row.cleared].label),
      h.OnClick(onPress, { propagation: "Stop" })
    ],
    [Icon(h, { name: clearedLooks[row.cleared].icon, size: 16 })]
  )

const rightClick =
  <M>(messages: RegisterMessages<M>, id: string) =>
  (_type: string, button: number, _sx: number, _sy: number, _time: number, x: number, y: number): Option.Option<M> =>
    button === 2 ? Option.some(messages.openMenu(id, x, y)) : Option.none()

const blankWarning = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>): ReadonlyArray<Html> =>
  props.warnings ? [h.div([h.Role("cell")], [])] : []

const compactAmount = <M>(h: HtmlBuilder<M>, outflow: string, inflow: string): Html =>
  h.div(
    [...sx(h, styles.cell, styles.right, outflow === "" ? styles.inflow : styles.outflow), h.Role("cell")],
    [outflow === "" ? inflow : `-${outflow}`]
  )

const row = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: RowView): Html =>
  h.div(
    [
      ...gridOf(h, props.warnings, styles.row, view.selected && styles.selected),
      h.Role("row"),
      h.AriaSelected(view.selected),
      h.Tabindex(-1),
      h.DataAttribute("transaction", view.id),
      h.DataAttribute("pane-item", ""),
      h.OnClick(props.messages.clickRow(view.id)),
      h.OnPointerDown(rightClick(props.messages, view.id)),
      h.OnContextMenu(props.messages.stay)
    ],
    [
      h.div(
        [...sx(h, styles.center), h.Role("cell")],
        [
          Checkbox(h, {
            label: `Select ${view.payee} on ${view.date}`,
            checked: view.selected ? "all" : "none",
            onToggle: props.messages.checkRow(view.id)
          })
        ]
      ),
      ...(props.warnings
        ? [
            h.div(
              [...sx(h, styles.warning), h.Role("cell")],
              view.needsCategory
                ? [
                    h.span(
                      [h.Role("img"), h.AriaLabel("Needs a category")],
                      [Icon(h, { name: "alertTriangle", size: 14 })]
                    )
                  ]
                : []
            )
          ]
        : []),
      h.div(
        [
          ...sxv(h, { "--flag": view.flag === null ? "transparent" : flagColors[view.flag] }, styles.flag),
          h.Role("cell")
        ],
        view.flag === null
          ? []
          : [h.span([h.Role("img"), h.AriaLabel(`${view.flag} flag`)], [Icon(h, { name: "flag", size: 14 })])]
      ),
      h.div([...sx(h, styles.cell), h.Role("cell")], [view.date]),
      h.div([...sx(h, styles.cell), h.Role("cell")], [view.payee]),
      h.div(
        [...sx(h, styles.cell, styles.categoryLine), h.Role("cell")],
        [...splitToggle(h, props, view), groupedCell(h, view.category)]
      ),
      h.div([...sx(h, styles.cell, styles.memo), h.Role("cell")], [view.memo]),
      h.div([...sx(h, styles.cell, styles.right, styles.outflow), h.Role("cell")], [view.outflow]),
      h.div([...sx(h, styles.cell, styles.right, styles.inflow), h.Role("cell")], [view.inflow]),
      h.div([...sx(h, styles.center), h.Role("cell")], [clearedIcon(h, view, props.messages.toggleCleared(view.id))])
    ]
  )

const toggleKeys = new Set(["Meta", "Control"])

const editorsOf = <M>(props: RegisterProps<M>): ReadonlyArray<EditorView> => [
  ...Option.toArray(props.adding),
  ...props.lines.flatMap((line) => (line._tag === "Editing" ? [line.editor] : []))
]

const picking = <M>(props: RegisterProps<M>): boolean => editorsOf(props).some((editor) => editor.picking !== null)

const keys =
  <M>(props: RegisterProps<M>, held: boolean) =>
  (key: string): Option.Option<M> => {
    const messages = props.messages

    if (key === "Shift") return Option.some(messages.holdKey("shift", held))

    if (toggleKeys.has(key)) return Option.some(messages.holdKey("toggle", held))

    if (picking(props)) return Option.none()

    return key === "Escape" && held ? Option.some(messages.escape) : Option.none()
  }

const input = <M>(
  h: HtmlBuilder<M>,
  label: string,
  value: string,
  placeholder: string,
  onInput: (text: string) => M,
  ...extra: ReadonlyArray<stylex.StyleXStyles | false>
): Html =>
  h.input([
    ...sx(h, styles.input, ...extra),
    h.AriaLabel(label),
    h.Value(value),
    h.Placeholder(placeholder),
    h.OnInput(onInput)
  ])

const editorKeys =
  <M>(messages: RegisterMessages<M>, editor: EditorView) =>
  (key: string): Option.Option<M> => {
    if (editor.picking !== null) return Option.none()

    if (key === "Escape") return Option.some(messages.editor.cancel)

    if (key !== "Enter") return Option.none()

    return Option.some(messages.editor.save)
  }

type EditorFields = {
  readonly date: Html
  readonly payee: ReadonlyArray<Html>
  readonly category: Html
  readonly memo: Html
  readonly outflow: Html
  readonly inflow: Html
}

const pickingLine = (editor: EditorView, line: number | null): boolean =>
  editor.picking !== null && editor.picking.line === line

const categoryPicker = <M>(
  h: HtmlBuilder<M>,
  props: RegisterProps<M>,
  editor: EditorView,
  line: number | null,
  chosen: { readonly key: string; readonly shown: string },
  onChoose: (key: string) => M
): Html => {
  const messages = props.messages.editor

  return CategoryPicker(h, {
    listId: `categories-${line === null ? "main" : String(line)}`,
    label: "Category",
    shown: chosen.shown,
    chosen: chosen.key,
    open: pickingLine(editor, line),
    full: props.compact,
    query: editor.picking?.query ?? "",
    groups: line === null ? editor.pickerGroups : editor.linePickerGroups,
    onOpen: messages.openPicker(line),
    onClose: messages.closePicker,
    chooseFirst: messages.chooseFirst,
    onSearch: messages.search,
    onChoose,
    stay: props.messages.stay,
    focus: messages.focus
  })
}

const removeLine = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, index: number): Html =>
  h.button(
    [
      ...sx(h, styles.removeLine),
      h.Type("button"),
      h.AriaLabel(`Remove split line ${String(index + 1)}`),
      h.OnClick(props.messages.editor.removeLine(index))
    ],
    [Icon(h, { name: "x", size: 14 })]
  )

const splitLine = <M>(
  h: HtmlBuilder<M>,
  props: RegisterProps<M>,
  editor: EditorView,
  entry: SplitLineView,
  index: number
): Html => {
  const messages = props.messages.editor

  return h.div(
    [...gridOf(h, props.warnings, styles.splitLine), h.Role("row"), h.AriaLabel(`Split line ${String(index + 1)}`)],
    [
      ...leadingBlanks(h, props),
      pickerCell(h, [
        categoryPicker(h, props, editor, index, { key: entry.category, shown: entry.shown }, (key) =>
          messages.lineCategory(index, key)
        )
      ]),
      cell(h, [input(h, "Memo", entry.memo, "Memo", (text) => messages.lineMemo(index, text))]),
      cell(h, [
        input(h, "Outflow", entry.outflow, "Outflow", (text) => messages.lineOutflow(index, text), styles.money)
      ]),
      cell(h, [input(h, "Inflow", entry.inflow, "Inflow", (text) => messages.lineInflow(index, text), styles.money)]),
      h.div([...sx(h, styles.center), h.Role("cell")], [removeLine(h, props, index)])
    ]
  )
}

const phoneLine = <M>(
  h: HtmlBuilder<M>,
  props: RegisterProps<M>,
  editor: EditorView,
  entry: SplitLineView,
  index: number
): Html => {
  const messages = props.messages.editor

  return h.div(
    [...sx(h, styles.phoneLine), h.Role("group"), h.AriaLabel(`Split line ${String(index + 1)}`)],
    [
      h.div(sx(h, styles.wide), [
        categoryPicker(h, props, editor, index, { key: entry.category, shown: entry.shown }, (key) =>
          messages.lineCategory(index, key)
        )
      ]),
      editor.inflowSplit
        ? input(h, "Inflow", entry.inflow, "Inflow", (text) => messages.lineInflow(index, text), styles.money)
        : input(h, "Outflow", entry.outflow, "Outflow", (text) => messages.lineOutflow(index, text), styles.money),
      input(h, "Memo", entry.memo, "Memo", (text) => messages.lineMemo(index, text)),
      removeLine(h, props, index)
    ]
  )
}

const splitAlert = <M>(h: HtmlBuilder<M>, editor: EditorView): ReadonlyArray<Html> =>
  editor.splitError === null
    ? []
    : [h.p([...sx(h, styles.editorError, styles.splitError), h.Role("alert")], [editor.splitError])]

const splitPage = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): Html =>
  h.div(
    [...sx(h, styles.splitPage), h.Role("dialog"), h.AriaModal(true), h.AriaLabel("Split Transaction")],
    [
      h.div(sx(h, styles.splitHead), [
        h.h2(sx(h, styles.splitTitle), ["Split Transaction"]),
        h.span(sx(h, styles.summaryTotal), [editor.payee === "" ? editor.total : `${editor.payee} ${editor.total}`])
      ]),
      h.div(sx(h, styles.splitBody), [
        ...editor.lines.map((entry, index) => phoneLine(h, props, editor, entry, index)),
        h.div(sx(h, styles.splitCaption), [
          SmallButton(h, { label: "Add line", icon: "plus", tone: "link", onPress: props.messages.editor.addLine }),
          h.span(sx(h, styles.splitLeft), [`Remaining ${editor.left}`])
        ]),
        ...splitAlert(h, editor)
      ]),
      h.div(sx(h, styles.actions), [
        h.div(sx(h, styles.buttons), [
          SmallButton(h, { label: "Cancel", tone: "quiet", onPress: props.messages.editor.category("") }),
          SmallButton(h, { label: "Done", tone: "primary", onPress: props.messages.editor.closeSplit })
        ])
      ])
    ]
  )

const splitChips = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): Html =>
  h.div(sx(h, styles.splitSummaryRow), [
    h.div(
      sx(h, styles.chips),
      editor.shares.map((share) => shareChip(h, share))
    ),
    SmallButton(h, { label: "Edit split", tone: "link", onPress: props.messages.editor.openSplit }),
    ...splitAlert(h, editor)
  ])

const wholeRow = <M>(h: HtmlBuilder<M>, children: ReadonlyArray<Html>): Html =>
  h.div([h.Role("row")], [h.div([h.Role("cell")], children)])

const phoneSplit = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): ReadonlyArray<Html> => {
  if (!editor.splitting) return []

  return [wholeRow(h, [editor.splitOpen ? splitPage(h, props, editor) : splitChips(h, props, editor)])]
}

const blankCell = <M>(h: HtmlBuilder<M>): Html => h.div([h.Role("cell")], [])

const leadingBlanks = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>): ReadonlyArray<Html> => [
  blankCell(h),
  ...blankWarning(h, props),
  blankCell(h),
  blankCell(h),
  blankCell(h)
]

const shareRow = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, share: SplitShareView): Html =>
  h.div(
    [...gridOf(h, props.warnings, styles.shareRow), h.Role("row"), h.AriaLabel(`Split: ${share.category}`)],
    [
      ...leadingBlanks(h, props),
      h.div(
        [...sx(h, styles.cell, styles.shareName), h.Role("cell")],
        [groupedCell(h, { _tag: "Name", text: share.category, group: share.group })]
      ),
      h.div([...sx(h, styles.cell, styles.muted), h.Role("cell")], [share.memo]),
      h.div([...sx(h, styles.cell, styles.right), h.Role("cell")], [share.outflow]),
      h.div([...sx(h, styles.cell, styles.right), h.Role("cell")], [share.inflow]),
      h.div([h.Role("cell")], [])
    ]
  )

const shareChip = <M>(h: HtmlBuilder<M>, share: SplitShareView): Html =>
  h.span(
    [...sx(h, styles.chip), h.AriaLabel(`Split: ${share.category}`)],
    [
      h.span(sx(h, styles.chipName), [share.category]),
      h.span(sx(h, styles.chipAmount), [share.outflow === "" ? share.inflow : `-${share.outflow}`])
    ]
  )

const splitLines = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): ReadonlyArray<Html> => {
  if (props.compact) return phoneSplit(h, props, editor)

  if (!editor.splitting) return []

  return [
    h.div(sx(h, styles.split), [
      ...editor.lines.map((entry, index) => splitLine(h, props, editor, entry, index)),
      h.div(
        [...gridOf(h, props.warnings, styles.splitFootRow), h.Role("row")],
        [
          ...leadingBlanks(h, props),
          cell(h, [
            SmallButton(h, { label: "Add line", icon: "plus", tone: "link", onPress: props.messages.editor.addLine })
          ]),
          h.div([h.Role("cell")], splitAlert(h, editor)),
          h.div(
            [...sx(h, styles.cell, styles.right, styles.splitLeft, styles.spanTwo), h.Role("cell")],
            [`Remaining ${editor.left}`]
          ),
          h.div([h.Role("cell")], [])
        ]
      )
    ])
  ]
}

const editorFields = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): EditorFields => {
  const messages = props.messages.editor
  const listId = "register-payees"

  return {
    date: h.input([
      ...sx(h, styles.input, editor.date._tag === "Invalid" && styles.invalid),
      h.Type("date"),
      h.AriaLabel("Date"),
      ...(editor.date._tag === "Invalid" ? [h.AriaInvalid(true), h.Title(Form.errors(editor.date).join(" "))] : []),
      h.Value(editor.date.value),
      h.OnInput(messages.date)
    ]),
    payee: [
      h.input([
        ...sx(h, styles.input),
        h.AriaLabel("Payee"),
        h.List(listId),
        h.Value(editor.payee),
        h.Placeholder("Payee"),
        h.OnInput(messages.payee),
        h.OnMount(messages.focus)
      ]),
      h.datalist(
        [h.Id(listId)],
        editor.payees.map((payee) => h.option([h.Value(payee)], []))
      )
    ],
    category: categoryPicker(
      h,
      props,
      editor,
      null,
      { key: editor.category, shown: editor.categoryShown },
      messages.category
    ),
    memo: input(h, "Memo", editor.memo, "Memo", messages.memo),
    outflow: input(h, "Outflow", editor.outflow, editor.outflowPlaceholder, messages.outflow, styles.money),
    inflow: input(h, "Inflow", editor.inflow, editor.inflowPlaceholder, messages.inflow, styles.money)
  }
}

const flags: ReadonlyArray<readonly [string, string]> = [
  ["none", "No flag"],
  ["red", "Red flag"],
  ["orange", "Orange flag"],
  ["yellow", "Yellow flag"],
  ["green", "Green flag"],
  ["blue", "Blue flag"],
  ["purple", "Purple flag"]
]

const flagPicker = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): Html =>
  h.select(
    [
      ...sx(h, styles.input, selectLook.chevron, styles.picker),
      h.AriaLabel("Flag"),
      h.OnChange(props.messages.editor.flag)
    ],
    flags.map(([value, label]) => h.option([h.Value(value), h.Selected(value === editor.flag)], [label]))
  )

const repeatPicker = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): ReadonlyArray<Html> =>
  editor.adding
    ? [
        h.select(
          [
            ...sx(h, styles.input, selectLook.chevron, styles.picker),
            h.AriaLabel("Repeat"),
            h.OnChange(props.messages.editor.repeat)
          ],
          editor.repeats.map(([value, label]) =>
            h.option([h.Value(value), h.Selected(value === editor.repeat)], [label])
          )
        )
      ]
    : []

const editorActions = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): Html =>
  h.div(
    [...sx(h, styles.actions), h.Role("row")],
    [
      h.div(
        [...sx(h, styles.actionsCell), h.Role("cell")],
        [
          ...Form.errors(editor.date).map((text) => h.p([...sx(h, styles.editorError), h.Role("alert")], [text])),
          h.div(sx(h, styles.pickers), [flagPicker(h, props, editor), ...repeatPicker(h, props, editor)]),
          h.div(sx(h, styles.buttons), [
            ...(editor.adding
              ? []
              : [SmallButton(h, { label: "Delete", tone: "danger", onPress: props.messages.editor.remove })]),
            SmallButton(h, { label: "Cancel", tone: "quiet", onPress: props.messages.editor.cancel }),
            SmallButton(h, {
              label: editor.saving ? "Saving…" : "Save",
              tone: "primary",
              disabled: editor.saving,
              onPress: props.messages.editor.save
            }),
            ...(editor.adding
              ? [
                  SmallButton(h, {
                    label: "Save and add another",
                    tone: "link",
                    onPress: props.messages.editor.saveAnother
                  })
                ]
              : [])
          ])
        ]
      )
    ]
  )

const pickerCell = <M>(h: HtmlBuilder<M>, children: ReadonlyArray<Html>): Html =>
  h.div([...sx(h, styles.cell, styles.openCell), h.Role("cell")], children)

const cell = <M>(h: HtmlBuilder<M>, children: ReadonlyArray<Html>): Html =>
  h.div([...sx(h, styles.cell), h.Role("cell")], children)

const editorRows = <M>(
  h: HtmlBuilder<M>,
  props: RegisterProps<M>,
  editor: EditorView,
  checkbox: ReadonlyArray<Html>
): ReadonlyArray<Html> => {
  const fields = editorFields(h, props, editor)

  return [
    h.div(
      [
        ...gridOf(h, props.warnings, styles.editing),
        h.Role("row"),
        h.AriaLabel("Transaction being edited"),
        h.OnKeyDownPreventDefault(editorKeys(props.messages, editor))
      ],
      [
        h.div([...sx(h, styles.center), h.Role("cell")], checkbox),
        ...blankWarning(h, props),
        h.div([h.Role("cell")], []),
        cell(h, [fields.date]),
        cell(h, fields.payee),
        pickerCell(h, [fields.category]),
        cell(h, [fields.memo]),
        cell(h, [fields.outflow]),
        cell(h, [fields.inflow]),
        h.div([h.Role("cell")], [])
      ]
    ),
    ...splitLines(h, props, editor),
    editorActions(h, props, editor)
  ]
}

const compactEditor = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): ReadonlyArray<Html> => {
  const fields = editorFields(h, props, editor)

  return [
    h.div(
      [
        ...sx(h, styles.compactEditor),
        h.Role("row"),
        h.AriaLabel("Transaction being edited"),
        h.OnKeyDownPreventDefault(editorKeys(props.messages, editor))
      ],
      [
        h.div([...sx(h, styles.wide), h.Role("cell")], [fields.date]),
        h.div([...sx(h, styles.wide), h.Role("cell")], fields.payee),
        h.div([...sx(h, styles.wide), h.Role("cell")], [fields.category]),
        h.div([...sx(h, styles.wide), h.Role("cell")], [fields.memo]),
        h.div([h.Role("cell")], [fields.outflow]),
        h.div([h.Role("cell")], [fields.inflow])
      ]
    ),
    ...splitLines(h, props, editor),
    editorActions(h, props, editor)
  ]
}

const compactRow = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: RowView): Html =>
  h.div(
    [
      ...sx(h, styles.row, styles.compactRow, view.selected && styles.selected),
      h.Role("row"),
      h.AriaSelected(view.selected),
      h.Tabindex(-1),
      h.DataAttribute("transaction", view.id),
      h.DataAttribute("pane-item", ""),
      h.OnClick(props.messages.clickRow(view.id))
    ],
    [
      h.div(
        [...sx(h, styles.cell, styles.payeeLine), h.Role("cell")],
        [
          ...(view.flag === null
            ? []
            : [
                h.span(
                  [
                    ...sxv(h, { "--flag": flagColors[view.flag] }, styles.flag),
                    h.Role("img"),
                    h.AriaLabel(`${view.flag} flag`)
                  ],
                  [Icon(h, { name: "flag", size: 12 })]
                )
              ]),
          h.span(sx(h, styles.payeeText), [view.payee])
        ]
      ),
      compactAmount(h, view.outflow, view.inflow),
      h.div(
        [...sx(h, styles.cell, styles.metaLine), h.Role("cell")],
        [h.span([], [view.date]), categoryCell(h, view.category)]
      ),
      h.div([...sx(h, styles.right), h.Role("cell")], [clearedIcon(h, view, props.messages.toggleCleared(view.id))]),
      ...(view.splits.length === 0
        ? []
        : [
            h.div(
              [...sx(h, styles.chips), h.Role("cell")],
              view.splits.map((share) => shareChip(h, share))
            )
          ])
    ]
  )

const wideLine = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, entry: Line): ReadonlyArray<Html> =>
  entry._tag === "Row"
    ? [
        row(h, props, entry.row),
        ...(entry.row.splitOpen ? entry.row.splits.map((share) => shareRow(h, props, share)) : [])
      ]
    : editorRows(h, props, entry.editor, [
        Checkbox(h, {
          label: "Select the transaction being edited",
          checked: entry.selected ? "all" : "none",
          onToggle: props.messages.checkRow(entry.id)
        })
      ])

const compactLine = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, entry: Line): ReadonlyArray<Html> =>
  entry._tag === "Row" ? [compactRow(h, props, entry.row)] : compactEditor(h, props, entry.editor)

const line = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, entry: Line): ReadonlyArray<Html> =>
  props.compact ? compactLine(h, props, entry) : wideLine(h, props, entry)

const adding = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, editor: EditorView): ReadonlyArray<Html> =>
  props.compact ? compactEditor(h, props, editor) : editorRows(h, props, editor, [])

const enterButton = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: ScheduledView): Html =>
  h.button(
    [
      ...sx(h, styles.enter),
      h.Type("button"),
      h.AriaLabel(`Enter ${view.payee} now`),
      h.Title("Enter now"),
      h.OnClick(props.messages.enter(view.id), { propagation: "Stop" })
    ],
    props.compact ? ["Enter"] : [Icon(h, { name: "cornerDownLeft", size: 16 })]
  )

const scheduledWide = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: ScheduledView): Html =>
  h.div(
    [...gridOf(h, props.warnings, styles.scheduledRow), h.Role("row"), h.AriaLabel(`${view.payee} ${view.date}`)],
    [
      h.div(
        [...sx(h, styles.center), h.Role("cell")],
        [h.span([h.Role("img"), h.AriaLabel("Scheduled")], [Icon(h, { name: "calendar", size: 14 })])]
      ),
      ...blankWarning(h, props),
      h.div([h.Role("cell")], []),
      h.div([...sx(h, styles.cell), h.Role("cell")], [view.date]),
      h.div([...sx(h, styles.cell), h.Role("cell")], [view.payee]),
      h.div([...sx(h, styles.cell), h.Role("cell")], [view.category]),
      h.div(
        [...sx(h, styles.cell, styles.memo), h.Role("cell")],
        [h.span(sx(h, styles.repeatNote), [view.repeat]), view.memo === "" ? "" : ` · ${view.memo}`]
      ),
      h.div([...sx(h, styles.cell, styles.right, styles.outflow), h.Role("cell")], [view.outflow]),
      h.div([...sx(h, styles.cell, styles.right, styles.inflow), h.Role("cell")], [view.inflow]),
      h.div([...sx(h, styles.center), h.Role("cell")], [enterButton(h, props, view)])
    ]
  )

const scheduledCompact = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>, view: ScheduledView): Html =>
  h.div(
    [...sx(h, styles.scheduledRow, styles.compactRow), h.Role("row"), h.AriaLabel(`${view.payee} ${view.date}`)],
    [
      h.div([...sx(h, styles.cell, styles.payeeLine), h.Role("cell")], [h.span(sx(h, styles.payeeText), [view.payee])]),
      compactAmount(h, view.outflow, view.inflow),
      h.div(
        [...sx(h, styles.cell, styles.metaLine), h.Role("cell")],
        [h.span([], [view.date]), h.span([], [view.category]), h.span(sx(h, styles.repeatNote), [view.repeat])]
      ),
      h.div([...sx(h, styles.right), h.Role("cell")], [enterButton(h, props, view)])
    ]
  )

const scheduledGroup = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>): ReadonlyArray<Html> =>
  props.scheduled.length === 0
    ? []
    : [
        h.div(
          [h.Role("rowgroup"), h.AriaLabel("Scheduled")],
          [
            h.div(
              [...sx(h, styles.scheduledHead), h.Role("row")],
              [h.span([h.Role("cell")], [`Scheduled (${String(props.scheduled.length)})`])]
            ),
            ...props.scheduled.map((view) =>
              props.compact ? scheduledCompact(h, props, view) : scheduledWide(h, props, view)
            )
          ]
        )
      ]

export const Register = <M>(h: HtmlBuilder<M>, props: RegisterProps<M>): Html =>
  h.div(
    [
      ...sx(h, styles.register),
      h.Role("table"),
      h.AriaLabel("Transactions"),
      h.DataAttribute("pane", "main"),
      h.Tabindex(-1),
      h.OnKeyDownPreventDefault(keys(props, true)),
      h.OnKeyUpPreventDefault(keys(props, false))
    ],
    [
      ...(props.compact ? [] : [header(h, props)]),
      ...Option.match(props.adding, { onNone: () => [], onSome: (editor) => adding(h, props, editor) }),
      ...scheduledGroup(h, props),
      ...props.lines.flatMap((entry) => line(h, props, entry)),
      ...(props.lines.length === 0 && Option.isNone(props.adding)
        ? [h.div(sx(h, styles.empty), ["No transactions yet."])]
        : [])
    ]
  )
