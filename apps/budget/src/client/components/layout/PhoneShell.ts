import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  shell: { display: "flex", flexDirection: "column", height: "100%" },
  body: {
    flex: 1,
    overflowY: "auto",
    overscrollBehavior: "contain",
    WebkitOverflowScrolling: "touch",
    position: "relative",
    paddingTop: "env(safe-area-inset-top)",
    paddingBottom: "28px",
    paddingLeft: "env(safe-area-inset-left)",
    paddingRight: "env(safe-area-inset-right)"
  },
  tabs: {
    display: "flex",
    position: "relative",
    zIndex: 1,
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingBottom: "max(18px, env(safe-area-inset-bottom))",
    paddingLeft: "env(safe-area-inset-left)",
    paddingRight: "env(safe-area-inset-right)"
  },
  tab: {
    flex: 1,
    minWidth: 0,
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.inkFaint,
    fontFamily: "inherit",
    fontSize: "12.5px",
    fontWeight: 650,
    paddingBlock: "8px",
    cursor: "pointer"
  },
  tabOn: { color: colors.accent },
  addSlot: { flex: "0 0 60px", display: "flex", justifyContent: "center", alignItems: "flex-start" },
  add: {
    appearance: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "52px",
    height: "52px",
    marginTop: "-18px",
    borderWidth: "4px",
    borderStyle: "solid",
    borderColor: colors.surface,
    borderRadius: "999px",
    backgroundColor: colors.accent,
    color: colors.accentInk,
    boxShadow: "0 6px 16px rgba(40, 30, 20, 0.22)",
    cursor: "pointer"
  },
  pill: {
    display: "inline-block",
    maxWidth: "100%",
    boxSizing: "border-box",
    paddingBlock: "6px",
    paddingInline: "6px",
    borderRadius: "999px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },
  pillOn: { backgroundColor: `color-mix(in srgb, ${colors.accent} 16%, transparent)` }
})

export type Tab<A> = { readonly value: A; readonly label: string }

export type PhoneShellProps<M, A> = {
  readonly tabs: ReadonlyArray<Tab<A>>
  readonly active: A
  readonly onChoose: (value: A) => M
  readonly children: ReadonlyArray<Html>
  readonly banner?: Html
  readonly add?: { readonly label: string; readonly onPress: M }
}

const tabButton = <M, const A extends string>(h: HtmlBuilder<M>, props: PhoneShellProps<M, A>, tab: Tab<A>): Html =>
  h.button(
    [
      ...sx(h, styles.tab, tab.value === props.active && styles.tabOn),
      h.Type("button"),
      h.AriaCurrent(tab.value === props.active ? "page" : "false"),
      h.OnClick(props.onChoose(tab.value))
    ],
    [h.span(sx(h, styles.pill, tab.value === props.active && styles.pillOn), [tab.label])]
  )

const addButton = <M>(h: HtmlBuilder<M>, add: { readonly label: string; readonly onPress: M }): Html =>
  h.div(sx(h, styles.addSlot), [
    h.button(
      [...sx(h, styles.add), h.Type("button"), h.AriaLabel(add.label), h.OnClick(add.onPress)],
      [Icon(h, { name: "plus", size: 24 })]
    )
  ])

const tabsWith = <M, const A extends string>(h: HtmlBuilder<M>, props: PhoneShellProps<M, A>): ReadonlyArray<Html> => {
  const tabs = props.tabs.map((tab) => tabButton(h, props, tab))

  if (props.add === undefined) return tabs
  const half = Math.ceil(tabs.length / 2)

  return [...tabs.slice(0, half), addButton(h, props.add), ...tabs.slice(half)]
}

export const PhoneShell = <M, const A extends string>(h: HtmlBuilder<M>, props: PhoneShellProps<M, A>): Html =>
  h.div(sx(h, styles.shell), [
    ...(props.banner === undefined ? [] : [props.banner]),
    h.main(sx(h, styles.body), props.children),
    h.nav(sx(h, styles.tabs), tabsWith(h, props))
  ])
