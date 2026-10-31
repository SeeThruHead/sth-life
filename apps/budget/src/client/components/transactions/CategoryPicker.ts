import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"

const styles = stylex.create({
  anchor: { position: "relative", minWidth: 0, width: "100%" },
  field: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "6px",
    width: "100%",
    height: "32px",
    paddingInline: "8px",
    boxSizing: "border-box",
    borderRadius: "6px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    font: "inherit",
    fontSize: "14px",
    textAlign: "left",
    cursor: "pointer"
  },
  typed: {
    cursor: "text",
    outline: { default: "none", ":focus": `2px solid ${colors.accent}` },
    outlineOffset: "-1px"
  },
  fieldText: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  placeholder: { color: colors.inkFaint },
  backdrop: { position: "fixed", inset: 0, zIndex: 20, cursor: "default" },
  panel: {
    position: "absolute",
    top: "calc(100% + 6px)",
    left: 0,
    zIndex: 21,
    width: "340px",
    maxHeight: "min(560px, 70vh)",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
    backgroundColor: colors.raised,
    color: colors.ink,
    borderRadius: shape.radiusRow,
    boxShadow: `0 0 0 1px ${colors.line}, 0 12px 32px rgba(40, 30, 20, 0.16)`,
    overflow: "hidden",
    cursor: "auto"
  },
  inline: {
    position: "static",
    width: "100%",
    maxHeight: "300px",
    marginTop: "6px",
    boxShadow: `0 0 0 1px ${colors.line}`
  },
  full: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 45,
    width: "auto",
    maxHeight: "none",
    borderRadius: 0,
    boxShadow: "none",
    fontFamily: shape.fontBody
  },
  head: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: "14px",
    paddingInline: "16px",
    backgroundColor: colors.surface,
    boxShadow: `inset 0 -1px 0 ${colors.line}`
  },
  title: { margin: 0, fontSize: "17px", fontWeight: 750 },
  close: {
    display: "inline-flex",
    padding: "6px",
    borderWidth: 0,
    borderStyle: "none",
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: colors.inkSoft,
    cursor: "pointer"
  },
  searchRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    margin: "10px",
    paddingInline: "10px",
    height: "36px",
    borderRadius: "8px",
    backgroundColor: colors.bg,
    color: colors.inkSoft
  },
  search: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    borderStyle: "none",
    outline: "none",
    backgroundColor: "transparent",
    color: colors.ink,
    font: "inherit",
    fontSize: "16px"
  },
  list: { flex: 1, overflowY: "auto", paddingBottom: "6px" },
  group: {
    position: "sticky",
    top: 0,
    margin: 0,
    paddingBlock: "6px",
    paddingInline: "14px",
    backgroundColor: colors.empty,
    color: colors.inkSoft,
    fontSize: "12px",
    fontWeight: 750,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },
  option: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    minHeight: "36px",
    paddingInline: "14px",
    boxSizing: "border-box",
    borderWidth: 0,
    borderStyle: "none",
    backgroundColor: { default: "transparent", ":hover": colors.bg },
    color: colors.ink,
    font: "inherit",
    fontSize: "14px",
    textAlign: "left",
    cursor: "pointer"
  },
  tall: { minHeight: "48px", fontSize: "16px" },
  first: { backgroundColor: `color-mix(in srgb, ${colors.accent} 14%, ${colors.raised})` },
  chosen: { fontWeight: 700 },
  name: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  check: { display: "inline-flex", width: "14px", color: colors.accent },
  amount: {
    paddingInline: "8px",
    paddingBlock: "2px",
    borderRadius: "999px",
    backgroundColor: colors.bg,
    color: colors.inkSoft,
    fontSize: "13px",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap"
  },
  overspent: { backgroundColor: colors.clay, color: colors.accentInk, fontWeight: 650 },
  empty: { margin: 0, paddingBlock: "14px", paddingInline: "14px", color: colors.inkSoft, fontSize: "14px" },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    padding: "10px",
    backgroundColor: colors.surface,
    boxShadow: `inset 0 1px 0 ${colors.line}`
  },
  action: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "32px",
    paddingInline: "10px",
    borderRadius: "999px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: { default: colors.raised, ":hover": colors.bg },
    color: colors.ink,
    font: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  }
})

export type PickerItem = {
  readonly value: string
  readonly label: string
  readonly available: string
  readonly overspent: boolean
}

export type PickerGroup = { readonly group: string; readonly items: ReadonlyArray<PickerItem> }

export type PickerAction = { readonly value: string; readonly label: string; readonly icon: IconName }

export type CategoryPickerProps<M> = {
  readonly listId: string
  readonly label: string
  readonly shown: string
  readonly chosen: string
  readonly open: boolean
  readonly full: boolean
  readonly inline?: boolean
  readonly query: string
  readonly groups: ReadonlyArray<PickerGroup>
  readonly actions: ReadonlyArray<PickerAction>
  readonly onOpen: M
  readonly onClose: M
  readonly onSearch: (text: string) => M
  readonly onChoose: (value: string) => M
  readonly stay: M
  readonly focus: MountAction<M>
}

const firstValue = (groups: ReadonlyArray<PickerGroup>): string | undefined => groups[0]?.items[0]?.value

const chooseFirst = <M>(props: CategoryPickerProps<M>): Option.Option<M> =>
  Option.map(Option.fromUndefinedOr(firstValue(props.groups)), props.onChoose)

const typedKeys =
  <M>(props: CategoryPickerProps<M>) =>
  (key: string, modifiers: { readonly shiftKey: boolean }): M => {
    if (!props.open) return props.stay
    if (key === "Escape") return props.onClose
    if (key === "Tab") return Option.getOrElse(chooseFirst(props), () => props.onClose)
    if (key !== "Enter") return props.stay
    if (modifiers.shiftKey) return props.stay

    return Option.getOrElse(chooseFirst(props), () => props.stay)
  }

const option = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>, item: PickerItem, first: boolean): Html =>
  h.button(
    [
      ...sx(
        h,
        styles.option,
        props.full && styles.tall,
        first && styles.first,
        item.value === props.chosen && styles.chosen
      ),
      h.Type("button"),
      h.Role("option"),
      h.AriaSelected(item.value === props.chosen),
      h.AriaLabel(`${item.label} ${item.available}`),
      h.OnClick(props.onChoose(item.value))
    ],
    [
      h.span(sx(h, styles.check), item.value === props.chosen ? [Icon(h, { name: "check", size: 14 })] : []),
      h.span(sx(h, styles.name), [item.label]),
      ...(item.available === ""
        ? []
        : [h.span(sx(h, styles.amount, item.overspent && styles.overspent), [item.available])])
    ]
  )

const groupBlock = <M>(
  h: HtmlBuilder<M>,
  props: CategoryPickerProps<M>,
  group: PickerGroup,
  first: string | undefined
): Html =>
  h.div(
    [h.Role("group"), h.AriaLabel(group.group)],
    [
      h.p([...sx(h, styles.group), h.AriaHidden(true)], [group.group]),
      ...group.items.map((item) => option(h, props, item, item.value === first))
    ]
  )

const listing = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): ReadonlyArray<Html> =>
  props.groups.length === 0
    ? [h.p(sx(h, styles.empty), ["No category matches."])]
    : props.groups.map((group) => groupBlock(h, props, group, firstValue(props.groups)))

const head = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): Html =>
  h.div(sx(h, styles.head), [
    h.h2(sx(h, styles.title), [props.label]),
    h.button(
      [...sx(h, styles.close), h.Type("button"), h.AriaLabel("Close categories"), h.OnClick(props.onClose)],
      [Icon(h, { name: "x", size: 18 })]
    )
  ])

const pickerKeys =
  <M>(props: CategoryPickerProps<M>) =>
  (key: string): Option.Option<M> => {
    if (key === "Escape") return Option.some(props.onClose)
    if (key !== "Enter") return Option.none()

    return chooseFirst(props)
  }

const search = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): Html =>
  h.div(sx(h, styles.searchRow), [
    Icon(h, { name: "search", size: 16 }),
    h.input([
      ...sx(h, styles.search),
      h.Type("search"),
      h.AriaLabel("Search categories"),
      h.Placeholder("Search categories"),
      h.Value(props.query),
      h.OnInput(props.onSearch),
      h.OnMount(props.focus)
    ])
  ])

const typed = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): Html =>
  h.input([
    ...sx(h, styles.field, styles.typed),
    h.Type("text"),
    h.Role("combobox"),
    h.AriaLabel(props.shown === "" ? props.label : `${props.label}: ${props.shown}`),
    h.AriaExpanded(props.open),
    h.AriaControls(props.listId),
    h.AriaAutocomplete("list"),
    h.Autocomplete("off"),
    h.Placeholder(props.label),
    h.Value(props.open ? props.query : props.shown),
    h.OnFocus(props.onOpen),
    h.OnClick(props.onOpen),
    h.OnInput(props.onSearch),
    h.OnKeyDown(typedKeys(props))
  ])

const tapped = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.field),
      h.Type("button"),
      h.AriaLabel(props.shown === "" ? props.label : `${props.label}: ${props.shown}`),
      h.AriaHasPopup("listbox"),
      h.AriaExpanded(props.open),
      h.OnClick(props.onOpen)
    ],
    [
      h.span(sx(h, styles.fieldText, props.shown === "" && styles.placeholder), [
        props.shown === "" ? props.label : props.shown
      ]),
      Icon(h, { name: "chevronDown", size: 14 })
    ]
  )

const panel = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): ReadonlyArray<Html> => [
  h.div([...sx(h, styles.backdrop), h.OnClick(props.onClose, { propagation: "Stop" })], []),
  h.div(
    [
      ...sx(h, styles.panel, props.inline === true && styles.inline, props.full && styles.full),
      h.Role("dialog"),
      h.AriaLabel(`Choose ${props.label.toLowerCase()}`),
      h.OnClick(props.stay, { propagation: "Stop" }),
      ...(props.full ? [h.OnKeyDownPreventDefault(pickerKeys(props))] : [])
    ],
    [
      ...(props.full ? [head(h, props), search(h, props)] : []),
      h.div(
        [...sx(h, styles.list), h.Id(props.listId), h.Role("listbox"), h.AriaLabel("Categories")],
        listing(h, props)
      ),
      ...(props.actions.length === 0
        ? []
        : [
            h.div(
              sx(h, styles.actions),
              props.actions.map((action) =>
                h.button(
                  [...sx(h, styles.action), h.Type("button"), h.OnClick(props.onChoose(action.value))],
                  [Icon(h, { name: action.icon, size: 14 }), action.label]
                )
              )
            )
          ])
    ]
  )
]

export const CategoryPicker = <M>(h: HtmlBuilder<M>, props: CategoryPickerProps<M>): Html =>
  h.div(sx(h, styles.anchor), [props.full ? tapped(h, props) : typed(h, props), ...(props.open ? panel(h, props) : [])])
