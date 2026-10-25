import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import { flagColors } from "./Register.ts"
import type { CategoryOptions, FlagColor } from "./Register.ts"

const styles = stylex.create({
  backdrop: { position: "fixed", inset: 0, zIndex: 30 },
  menu: {
    position: "fixed",
    left: "var(--x)",
    top: "var(--y)",
    zIndex: 31,
    display: "flex",
    alignItems: "flex-start",
    gap: "4px",
    fontFamily: shape.fontBody,
    fontSize: "13px",
    color: colors.ink
  },
  panel: {
    display: "flex",
    flexDirection: "column",
    minWidth: "200px",
    maxHeight: "360px",
    overflowY: "auto",
    padding: "6px",
    boxSizing: "border-box",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: `0 0 0 1px ${colors.line}, 0 12px 32px rgba(40, 30, 20, 0.16)`
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    paddingBlock: "6px",
    paddingInline: "8px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.ink,
    font: "inherit",
    textAlign: "left",
    cursor: "pointer"
  },
  open: { backgroundColor: colors.railHover },
  grow: { flex: 1 },
  danger: { color: colors.clay },
  divider: { height: "1px", marginBlock: "4px", backgroundColor: colors.line },
  swatch: { width: "12px", height: "12px", borderRadius: "3px", backgroundColor: "var(--swatch)" },
  heading: {
    paddingBlock: "6px 2px",
    paddingInline: "8px",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  memo: {
    width: "220px",
    height: "30px",
    paddingInline: "8px",
    boxSizing: "border-box",
    borderRadius: "8px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    fontFamily: shape.fontBody,
    fontSize: "13px"
  }
})

export type Submenu = "flag" | "category" | "memo" | "account"

export type ContextMenuProps<M> = {
  readonly x: number
  readonly y: number
  readonly submenu: Option.Option<Submenu>
  readonly memo: string
  readonly categories: CategoryOptions
  readonly accounts: ReadonlyArray<{ readonly id: string; readonly name: string }>
  readonly messages: {
    readonly open: (submenu: Submenu) => M
    readonly typedMemo: (text: string) => M
    readonly saveMemo: M
    readonly cleared: M
    readonly uncleared: M
    readonly duplicate: M
    readonly flag: (flag: FlagColor | "none") => M
    readonly categorize: (key: string) => M
    readonly move: (accountId: string) => M
    readonly remove: M
    readonly close: M
    readonly stay: M
    readonly place: MountAction<M>
  }
}

const item = <M>(h: HtmlBuilder<M>, label: string, onPress: M, extra: ReadonlyArray<Html> = [], danger = false): Html =>
  h.button(
    [...sx(h, styles.item, danger && styles.danger), h.Type("button"), h.Role("menuitem"), h.OnClick(onPress)],
    [...extra, h.span(sx(h, styles.grow), [label])]
  )

const opener = <M>(h: HtmlBuilder<M>, props: ContextMenuProps<M>, label: string, which: Submenu): Html => {
  const open = Option.contains(props.submenu, which)

  return h.button(
    [
      ...sx(h, styles.item, open && styles.open),
      h.Type("button"),
      h.Role("menuitem"),
      h.AriaHasPopup("menu"),
      h.AriaExpanded(open),
      h.OnClick(props.messages.open(which)),
      h.OnMouseEnter(props.messages.open(which))
    ],
    [h.span(sx(h, styles.grow), [label]), Icon(h, { name: "chevronRight", size: 14 })]
  )
}

const divider = <M>(h: HtmlBuilder<M>): Html => h.div([...sx(h, styles.divider), h.Role("separator")], [])

const flags: ReadonlyArray<readonly [FlagColor, string]> = [
  ["red", "Red"],
  ["orange", "Orange"],
  ["yellow", "Yellow"],
  ["green", "Green"],
  ["blue", "Blue"],
  ["purple", "Purple"]
]

const submenuItems = <M>(h: HtmlBuilder<M>, props: ContextMenuProps<M>, which: Submenu): ReadonlyArray<Html> => {
  switch (which) {
    case "flag":
      return [
        ...flags.map(([flag, label]) =>
          item(h, label, props.messages.flag(flag), [
            h.span(sxv(h, { "--swatch": flagColors[flag] }, styles.swatch), [])
          ])
        ),
        divider(h),
        item(h, "Clear Flag", props.messages.flag("none"))
      ]
    case "category":
      return [
        item(h, "Inflow: Ready to Assign", props.messages.categorize("ready")),
        ...props.categories.flatMap((group) => [
          h.div(sx(h, styles.heading), [group.group]),
          ...group.items.map((entry) => item(h, entry.label, props.messages.categorize(entry.value)))
        ])
      ]
    case "memo":
      return [
        h.input([
          ...sx(h, styles.memo),
          h.AriaLabel("Memo for the selected transactions"),
          h.Placeholder("Enter memo..."),
          h.Value(props.memo),
          h.OnInput(props.messages.typedMemo),
          h.OnKeyDownPreventDefault((key: string) =>
            key === "Enter" ? Option.some(props.messages.saveMemo) : Option.none()
          )
        ])
      ]
    case "account":
      return props.accounts.map((account) => item(h, account.name, props.messages.move(account.id)))
  }
}

const labels: { readonly [which in Submenu]: string } = {
  flag: "Flag",
  category: "Categorize",
  memo: "Edit Memo",
  account: "Move to Account"
}

export const ContextMenu = <M>(h: HtmlBuilder<M>, props: ContextMenuProps<M>): ReadonlyArray<Html> => [
  h.div(
    [
      ...sx(h, styles.backdrop),
      h.DataAttribute("backdrop", ""),
      h.OnClick(props.messages.close),
      h.OnContextMenu(props.messages.close)
    ],
    []
  ),
  h.div(
    [
      ...sxv(h, { "--x": `${props.x}px`, "--y": `${props.y}px` }, styles.menu),
      h.DataAttribute("place", "cursor"),
      h.OnMount(props.messages.place),
      h.OnClick(props.messages.stay, { propagation: "Stop" }),
      h.OnKeyDownPreventDefault((key: string) => (key === "Escape" ? Option.some(props.messages.close) : Option.none()))
    ],
    [
      h.div(
        [...sx(h, styles.panel), h.Role("menu"), h.AriaLabel("Transaction actions")],
        [
          item(h, "Mark as Cleared", props.messages.cleared),
          item(h, "Mark as Uncleared", props.messages.uncleared),
          item(h, "Duplicate", props.messages.duplicate),
          divider(h),
          opener(h, props, "Flag", "flag"),
          opener(h, props, "Categorize", "category"),
          opener(h, props, "Edit Memo", "memo"),
          divider(h),
          opener(h, props, "Move to Account", "account"),
          divider(h),
          item(h, "Delete", props.messages.remove, [Icon(h, { name: "trash", size: 14 })], true)
        ]
      ),
      ...Option.match(props.submenu, {
        onNone: () => [],
        onSome: (which) => [
          h.div(
            [
              ...sx(h, styles.panel),
              h.Role("menu"),
              h.AriaLabel(labels[which]),
              h.DataAttribute("place", "beside"),
              h.OnMount(props.messages.place)
            ],
            submenuItems(h, props, which)
          )
        ]
      })
    ]
  )
]
