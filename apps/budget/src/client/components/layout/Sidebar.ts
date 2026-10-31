import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"

const styles = stylex.create({
  side: {
    display: "flex",
    flexDirection: "column",
    width: "260px",
    height: "100%",
    flexShrink: 0,
    boxSizing: "border-box",
    backgroundColor: colors.rail,
    color: colors.railInk,
    fontFamily: shape.fontBody,
    borderRight: `1px solid ${colors.line}`
  },
  brand: { paddingBlock: "14px", paddingInline: "16px", borderBottom: `1px solid ${colors.line}` },
  brandName: { margin: 0, fontFamily: shape.fontDisplay, fontSize: "16px", fontWeight: shape.displayWeight },
  brandHint: { margin: 0, fontSize: "12px", color: colors.railInkFaint },
  links: { display: "flex", flexDirection: "column", gap: "2px", paddingTop: "10px", paddingInline: "8px" },
  link: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    height: "36px",
    paddingInline: "10px",
    boxSizing: "border-box",
    borderWidth: 0,
    borderRadius: "10px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.railInk,
    font: "inherit",
    fontSize: "14px",
    textAlign: "left",
    outline: { default: "none", ":focus-visible": `2px solid ${colors.accent}` },
    outlineOffset: "-2px",
    cursor: "pointer"
  },
  active: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.accent} 16%, transparent)`,
      ":hover": `color-mix(in srgb, ${colors.accent} 22%, transparent)`
    },
    color: colors.accent,
    fontWeight: 700
  },
  linkLabel: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  accounts: { flex: 1, minHeight: 0, overflowY: "auto", paddingTop: "14px", paddingInline: "8px" },
  group: { marginBottom: "8px" },
  groupHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingBlock: "4px",
    paddingInline: "6px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.railInkSoft,
    font: "inherit",
    fontSize: "12px",
    fontWeight: 750,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    outline: { default: "none", ":focus-visible": `2px solid ${colors.accent}` },
    outlineOffset: "-2px",
    cursor: "pointer"
  },
  groupLabel: { display: "inline-flex", alignItems: "center", gap: "4px" },
  account: { height: "32px", paddingLeft: "22px", fontSize: "13px" },
  balance: { fontSize: "12px", color: colors.railInkSoft, fontVariantNumeric: "tabular-nums" },
  negative: { color: colors.clay },
  add: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    paddingBlock: "6px",
    paddingInline: "6px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.accent,
    font: "inherit",
    fontSize: "12px",
    fontWeight: 700,
    outline: { default: "none", ":focus-visible": `2px solid ${colors.accent}` },
    outlineOffset: "-2px",
    cursor: "pointer"
  },
  footer: { padding: "10px", borderTop: `1px solid ${colors.line}` },
  contents: { display: "contents" },
  full: { width: "100%", borderRight: "none" }
})

export type SidebarLink<M> = {
  readonly label: string
  readonly icon: IconName
  readonly active: boolean
  readonly onPress: M
  readonly end?: string
}

export type SidebarAccount<M> = {
  readonly name: string
  readonly balance: string
  readonly negative: boolean
  readonly active: boolean
  readonly onPress: M
}

export type SidebarGroup<M> = {
  readonly label: string
  readonly total: string
  readonly collapsed: boolean
  readonly onToggle: M
  readonly accounts: ReadonlyArray<SidebarAccount<M>>
}

export type SidebarProps<M> = {
  readonly budgetName: string
  readonly links: ReadonlyArray<SidebarLink<M>>
  readonly groups: ReadonlyArray<SidebarGroup<M>>
  readonly onAddAccount: M
  readonly footer: ReadonlyArray<SidebarLink<M>>
  readonly overlay: ReadonlyArray<Html>
  readonly phone: boolean
}

const link = <M>(h: HtmlBuilder<M>, entry: SidebarLink<M>): Html =>
  h.button(
    [
      ...sx(h, styles.link, entry.active && styles.active),
      h.Type("button"),
      h.AriaCurrent(entry.active ? "page" : "false"),
      h.DataAttribute("pane-item", ""),
      h.OnClick(entry.onPress)
    ],
    [Icon(h, { name: entry.icon, size: 18 }), h.span(sx(h, styles.linkLabel), [entry.label])]
  )

const account = <M>(h: HtmlBuilder<M>, entry: SidebarAccount<M>): Html =>
  h.button(
    [
      ...sx(h, styles.link, styles.account, entry.active && styles.active),
      h.Type("button"),
      h.AriaCurrent(entry.active ? "page" : "false"),
      h.DataAttribute("pane-item", ""),
      h.OnClick(entry.onPress)
    ],
    [
      Icon(h, { name: "buildingBank", size: 16 }),
      h.span(sx(h, styles.linkLabel), [entry.name]),
      h.span(sx(h, styles.balance, entry.negative && styles.negative), [entry.balance])
    ]
  )

const group = <M>(h: HtmlBuilder<M>, entry: SidebarGroup<M>): Html =>
  h.div(sx(h, styles.group), [
    h.button(
      [
        ...sx(h, styles.groupHead),
        h.Type("button"),
        h.AriaExpanded(!entry.collapsed),
        h.DataAttribute("pane-item", ""),
        h.OnClick(entry.onToggle)
      ],
      [
        h.span(sx(h, styles.groupLabel), [
          Icon(h, { name: entry.collapsed ? "chevronRight" : "chevronDown", size: 12 }),
          entry.label
        ]),
        h.span([], [entry.total])
      ]
    ),
    ...(entry.collapsed ? [] : entry.accounts.map((item) => account(h, item)))
  ])

const nav = <M>(h: HtmlBuilder<M>, props: SidebarProps<M>): Html =>
  h.nav(
    [...sx(h, styles.side, props.phone && styles.full), h.AriaLabel("Budget"), h.DataAttribute("pane", "sidebar")],
    [
      h.div(sx(h, styles.brand), [
        h.p(sx(h, styles.brandName), [props.budgetName]),
        h.p(sx(h, styles.brandHint), ["Personal Budget"])
      ]),
      h.div(
        sx(h, styles.links),
        props.links.map((entry) => link(h, entry))
      ),
      h.div(sx(h, styles.accounts), [
        ...props.groups.map((entry) => group(h, entry)),
        h.button(
          [...sx(h, styles.add), h.Type("button"), h.DataAttribute("pane-item", ""), h.OnClick(props.onAddAccount)],
          [Icon(h, { name: "plus", size: 14 }), "Add Account"]
        )
      ]),
      h.div(
        sx(h, styles.footer),
        props.footer.map((entry) => link(h, entry))
      )
    ]
  )

export const Sidebar = <M>(h: HtmlBuilder<M>, props: SidebarProps<M>): Html =>
  h.div(sx(h, styles.contents), [nav(h, props), ...props.overlay])
