import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  panes: {
    flex: 1,
    minHeight: 0,
    display: "grid",
    marginInline: "-18px",
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line
  },
  together: {
    gridAutoRows: "max-content",
    alignContent: "start",
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: `${colors.line} transparent`
  },
  even: {
    gridTemplateColumns: {
      default: "calc(var(--screen-width, 100vw) / 2) minmax(0, 1fr)",
      "@media (horizontal-viewport-segments: 2)":
        "env(viewport-segment-width 0 0) calc(env(viewport-segment-left 1 0) - env(viewport-segment-right 0 0)) env(viewport-segment-width 1 0)"
    }
  },
  wide: { gridTemplateColumns: "minmax(0, 2fr) minmax(340px, 1fr)" },
  pane: {
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: `${colors.line} transparent`,
    paddingInline: "18px",
    paddingBottom: "28px"
  },
  hiddenBar: { scrollbarWidth: "none", "::-webkit-scrollbar": { display: "none" } },
  carried: { overflowY: "visible", minHeight: "auto" },
  second: {
    gridColumn: { default: "auto", "@media (horizontal-viewport-segments: 2)": "3" },
    borderLeftWidth: { default: "1px", "@media (horizontal-viewport-segments: 2)": 0 },
    borderLeftStyle: "solid",
    borderLeftColor: colors.line
  },
  lock: {
    appearance: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "40px",
    height: "40px",
    padding: 0,
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: "transparent",
    color: colors.inkSoft,
    cursor: "pointer",
    ":hover": { backgroundColor: colors.empty }
  },
  locked: { color: colors.accent },
  icon: { width: "22px", height: "22px" }
})

export type PaneProps = {
  readonly name: "first" | "second"
  readonly label: string
  readonly children: ReadonlyArray<Html>
}

const pane = <M>(h: HtmlBuilder<M>, props: PaneProps, together: boolean): Html =>
  h.section(
    [
      ...sx(
        h,
        styles.pane,
        props.name === "first" && styles.hiddenBar,
        props.name === "second" && styles.second,
        together && styles.carried
      ),
      h.AriaLabel(props.label),
      h.DataAttribute("pane", props.name),
      h.Tabindex(0)
    ],
    props.children
  )

export type PanesProps = {
  readonly split: "even" | "wide"
  readonly together: boolean
  readonly first: PaneProps
  readonly second: PaneProps
}

export const Panes = <M>(h: HtmlBuilder<M>, props: PanesProps): Html =>
  h.div(
    [
      ...sx(h, styles.panes, props.split === "even" ? styles.even : styles.wide, props.together && styles.together),
      h.DataAttribute("panes", props.together ? "together" : "apart"),
      ...(props.together ? [h.Tabindex(0), h.Role("region"), h.AriaLabel("Plan")] : [])
    ],
    [pane(h, props.first, props.together), pane(h, props.second, props.together)]
  )

export type ScrollLockProps<M> = { readonly locked: boolean; readonly onToggle: M }

const closed = "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"
const open = "M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5z"

export const ScrollLock = <M>(h: HtmlBuilder<M>, props: ScrollLockProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.lock, props.locked && styles.locked),
      h.Type("button"),
      h.AriaLabel("Scroll together"),
      h.AriaPressed(props.locked ? "true" : "false"),
      h.OnClick(props.onToggle)
    ],
    [
      h.svg(
        [
          ...sx(h, styles.icon),
          h.ViewBox("0 0 24 24"),
          h.Fill("none"),
          h.Stroke("currentColor"),
          h.StrokeWidth(props.locked ? "2.4" : "2"),
          h.AriaHidden(true)
        ],
        [h.path([h.D(props.locked ? closed : open)], [])]
      )
    ]
  )
