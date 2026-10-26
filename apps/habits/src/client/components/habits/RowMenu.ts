import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const brick = `color-mix(in oklab, ${colors.clay} 75%, ${colors.ink})`

const rise = stylex.keyframes({
  "0%": { transform: "translateY(24px)", opacity: 0 },
  "100%": { transform: "none", opacity: 1 }
})

const fade = stylex.keyframes({ "0%": { opacity: 0 }, "100%": { opacity: 1 } })

const styles = stylex.create({
  backdrop: { position: "fixed", inset: 0, zIndex: 40, borderWidth: 0, borderStyle: "none", padding: 0, margin: 0 },
  dim: {
    backgroundColor: `color-mix(in oklab, ${colors.ink} 38%, transparent)`,
    animationName: fade,
    animationDuration: "160ms"
  },
  clear: { backgroundColor: "transparent" },
  sheet: {
    position: "fixed",
    left: "8px",
    right: "8px",
    bottom: "max(8px, env(safe-area-inset-bottom))",
    zIndex: 41,
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    animationName: rise,
    animationDuration: "200ms",
    animationTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)"
  },
  group: { backgroundColor: colors.surface, borderRadius: "16px", overflow: "hidden" },
  head: {
    paddingBlock: "14px 10px",
    paddingInline: "18px",
    textAlign: "center",
    color: colors.inkSoft,
    fontSize: "13px",
    boxShadow: `inset 0 -1px 0 0 ${colors.line}`
  },
  title: { color: colors.ink, fontSize: "16px", fontWeight: 750, marginBottom: "2px" },
  sheetItem: {
    display: "block",
    width: "100%",
    textAlign: "left",
    borderWidth: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    paddingBlock: "15px",
    paddingInline: "18px",
    fontSize: "17px",
    fontFamily: "inherit",
    color: colors.ink,
    boxShadow: `inset 0 1px 0 0 ${colors.line}`,
    cursor: "pointer",
    ":active": { backgroundColor: colors.empty }
  },
  firstItem: { boxShadow: "none" },
  brick: { color: brick, fontWeight: 750 },
  cancel: { textAlign: "center", fontWeight: 750, boxShadow: "none" },
  popover: {
    position: "fixed",
    top: "var(--menu-top, 0px)",
    left: "var(--menu-left, 0px)",
    opacity: "var(--menu-shown, 0)",
    zIndex: 41,
    minWidth: "236px",
    padding: "6px",
    borderRadius: "14px",
    backgroundColor: colors.raised,
    boxShadow: "0 10px 30px rgba(60, 40, 20, 0.18), 0 1px 3px rgba(60, 40, 20, 0.12)"
  },
  menuItem: {
    display: "block",
    width: "100%",
    textAlign: "left",
    borderWidth: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    borderRadius: "9px",
    paddingBlock: "10px",
    paddingInline: "12px",
    fontSize: "15px",
    fontFamily: "inherit",
    color: colors.ink,
    cursor: "pointer",
    ":hover": { backgroundColor: colors.empty },
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "-2px" }
  }
})

export type MenuItem<M> = { readonly label: string; readonly brick: boolean; readonly onPress: M }

type MenuProps<M> = {
  readonly title: string
  readonly note: string
  readonly items: ReadonlyArray<MenuItem<M>>
  readonly onClose: M
  readonly onTouch: M
}

const backdrop = <M>(h: HtmlBuilder<M>, onClose: M, dim: boolean): Html =>
  h.button(
    [...sx(h, styles.backdrop, dim ? styles.dim : styles.clear), h.AriaLabel("Close menu"), h.OnClick(onClose)],
    []
  )

export const ActionSheet = <M>(h: HtmlBuilder<M>, props: MenuProps<M>): Html =>
  h.div(
    [
      h.Role("dialog"),
      h.AriaLabel(`${props.title} actions`),
      h.OnPointerDown(() => Option.some(props.onTouch)),
      h.OnKeyDown(() => props.onTouch)
    ],
    [
      backdrop(h, props.onClose, true),
      h.div(sx(h, styles.sheet), [
        h.div(sx(h, styles.group), [
          h.div(sx(h, styles.head), [
            h.div(sx(h, styles.title), [props.title]),
            ...(props.note === "" ? [] : [props.note])
          ]),
          ...props.items.map((item, index) =>
            h.button(
              [
                ...sx(h, styles.sheetItem, index === 0 && styles.firstItem, item.brick && styles.brick),
                h.OnClick(item.onPress)
              ],
              [item.label]
            )
          )
        ]),
        h.div(sx(h, styles.group), [
          h.button([...sx(h, styles.sheetItem, styles.cancel), h.OnClick(props.onClose)], ["Cancel"])
        ])
      ])
    ]
  )

export const ActionMenu = <M>(h: HtmlBuilder<M>, props: MenuProps<M> & { readonly place: MountAction<M> }): Html =>
  h.div(
    [
      h.Role("dialog"),
      h.AriaLabel(`${props.title} actions`),
      h.OnPointerDown(() => Option.some(props.onTouch)),
      h.OnKeyDown(() => props.onTouch)
    ],
    [
      backdrop(h, props.onClose, false),
      h.div(
        [...sx(h, styles.popover), h.Role("menu"), h.OnMount(props.place)],
        props.items.map((item) =>
          h.button(
            [...sx(h, styles.menuItem, item.brick && styles.brick), h.Role("menuitem"), h.OnClick(item.onPress)],
            [item.label]
          )
        )
      )
    ]
  )
