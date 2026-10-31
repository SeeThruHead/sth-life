import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  shell: { display: "grid", gridTemplateColumns: "232px minmax(0, 1fr)", height: "100%" },
  column: { display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, height: "100%" },
  grow: { flex: 1, minHeight: 0 },
  side: {
    backgroundColor: colors.rail,
    color: colors.railInk,
    borderRightWidth: "1px",
    borderRightStyle: "solid",
    borderRightColor: colors.line,
    paddingBlock: "26px",
    paddingInline: "16px",
    paddingLeft: "max(16px, env(safe-area-inset-left))",
    display: "flex",
    flexDirection: "column",
    gap: "22px",
    overflowY: "auto"
  },
  brand: { fontFamily: shape.fontDisplay, fontSize: "22px", fontWeight: shape.displayWeight, paddingInline: "10px" },
  group: { display: "flex", flexDirection: "column", gap: "2px" },
  groupTitle: {
    fontSize: "11px",
    fontWeight: 750,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: colors.railInkFaint,
    paddingInline: "10px",
    marginBottom: "6px"
  },
  item: {
    appearance: "none",
    textAlign: "left",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: "transparent",
    color: colors.railInkSoft,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 600,
    paddingBlock: "8px",
    paddingInline: "12px",
    outline: { default: "none", ":focus-visible": `2px solid ${colors.accent}` },
    outlineOffset: "-2px",
    cursor: "pointer",
    ":hover": { backgroundColor: colors.railHover }
  },
  itemOn: { backgroundColor: "color-mix(in oklab, var(--accent) 14%, transparent)", color: colors.railInk },
  main: {
    paddingBlock: "28px 48px",
    paddingInline: "36px",
    paddingRight: "max(36px, env(safe-area-inset-right))",
    minWidth: 0,
    overflowY: "auto",
    overscrollBehavior: "contain"
  },
  flush: { paddingBlock: 0, paddingInline: 0, paddingRight: 0 }
})

export type NavItem<A> = { readonly value: A; readonly label: string }

export type NavGroup<A> = { readonly title: string; readonly items: ReadonlyArray<NavItem<A>> }

export type DeskShellProps<M, A> = {
  readonly brand: string
  readonly groups: ReadonlyArray<NavGroup<A>>
  readonly active: A
  readonly onChoose: (value: A) => M
  readonly flush?: boolean
  readonly children: ReadonlyArray<Html>
  readonly banner?: Html
}

export const DeskShell = <M, const A extends string>(h: HtmlBuilder<M>, props: DeskShellProps<M, A>): Html =>
  h.div(sx(h, styles.shell), [
    h.nav(sx(h, styles.side), [
      h.div(sx(h, styles.brand), [props.brand]),
      ...props.groups.map((group) =>
        h.div(sx(h, styles.group), [
          h.div(sx(h, styles.groupTitle), [group.title]),
          ...group.items.map((item) =>
            h.button(
              [
                ...sxv(h, { "--accent": colors.accent }, styles.item, item.value === props.active && styles.itemOn),
                h.Type("button"),
                h.AriaCurrent(item.value === props.active ? "page" : "false"),
                h.OnClick(props.onChoose(item.value))
              ],
              [item.label]
            )
          )
        ])
      )
    ]),
    h.div(sx(h, styles.column), [
      ...(props.banner === undefined ? [] : [props.banner]),
      h.main(sx(h, styles.main, styles.grow, props.flush === true && styles.flush), props.children)
    ])
  ])
