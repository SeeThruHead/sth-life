import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  shell: { display: "flex", flexDirection: "column", height: "100%" },
  body: {
    flex: 1,
    overflowY: "auto",
    overscrollBehavior: "contain",
    WebkitOverflowScrolling: "touch",
    position: "relative",
    paddingTop: "env(safe-area-inset-top)",
    paddingLeft: "env(safe-area-inset-left)",
    paddingRight: "env(safe-area-inset-right)"
  },
  tabs: {
    display: "flex",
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
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.inkFaint,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    paddingBlock: "8px",
    cursor: "pointer"
  },
  tabOn: { color: colors.accent },
  pill: { display: "inline-block", paddingBlock: "6px", paddingInline: "14px", borderRadius: "999px" },
  pillOn: { backgroundColor: `color-mix(in srgb, ${colors.accent} 16%, transparent)` }
})

export type Tab<A> = { readonly value: A; readonly label: string }

export type PhoneShellProps<M, A> = {
  readonly tabs: ReadonlyArray<Tab<A>>
  readonly active: A
  readonly onChoose: (value: A) => M
  readonly children: ReadonlyArray<Html>
  readonly banner?: Html
}

export const PhoneShell = <M, const A extends string>(h: HtmlBuilder<M>, props: PhoneShellProps<M, A>): Html =>
  h.div(sx(h, styles.shell), [
    ...(props.banner === undefined ? [] : [props.banner]),
    h.main(sx(h, styles.body), props.children),
    h.nav(
      sx(h, styles.tabs),
      props.tabs.map((tab) =>
        h.button(
          [
            ...sx(h, styles.tab, tab.value === props.active && styles.tabOn),
            h.Type("button"),
            h.AriaCurrent(tab.value === props.active ? "page" : "false"),
            h.OnClick(props.onChoose(tab.value))
          ],
          [h.span(sx(h, styles.pill, tab.value === props.active && styles.pillOn), [tab.label])]
        )
      )
    )
  ])
