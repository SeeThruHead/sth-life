import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  anchor: { position: "relative", display: "inline-flex", minWidth: 0, maxWidth: "100%" },
  backdrop: { position: "fixed", inset: 0, zIndex: 20, cursor: "default" },
  panel: {
    position: "absolute",
    top: "calc(100% + 6px)",
    zIndex: 21,
    minWidth: "220px",
    padding: "12px",
    boxSizing: "border-box",
    backgroundColor: colors.raised,
    color: colors.ink,
    borderRadius: shape.radiusRow,
    boxShadow: `0 0 0 1px ${colors.line}, 0 12px 32px rgba(40, 30, 20, 0.16)`,
    textAlign: "left",
    fontSize: "14px",
    cursor: "auto"
  },
  start: { left: 0 },
  end: { right: 0 },
  center: { left: "50%", transform: "translateX(-50%)" }
})

export type PopoverProps<M> = {
  readonly label: string
  readonly open: boolean
  readonly align?: "start" | "end" | "center"
  readonly width?: number
  readonly onClose: M
  readonly stay: M
  readonly place: MountAction<M>
  readonly target: Html
  readonly children: ReadonlyArray<Html>
}

const panel = <M>(h: HtmlBuilder<M>, props: PopoverProps<M>): ReadonlyArray<Html> => [
  h.div(
    [...sx(h, styles.backdrop), h.DataAttribute("backdrop", ""), h.OnClick(props.onClose, { propagation: "Stop" })],
    []
  ),
  h.div(
    [
      ...sx(h, styles.panel, styles[props.align ?? "start"]),
      h.Role("dialog"),
      h.AriaLabel(props.label),
      h.Style({ width: `${props.width ?? 240}px` }),
      h.Tabindex(-1),
      h.DataAttribute("place", "below"),
      h.OnMount(props.place),
      h.OnClick(props.stay, { propagation: "Stop" })
    ],
    props.children
  )
]

export const Popover = <M>(h: HtmlBuilder<M>, props: PopoverProps<M>): Html =>
  h.div(
    [
      ...sx(h, styles.anchor),
      ...(props.open
        ? [h.OnKeyDownPreventDefault((key: string) => (key === "Escape" ? Option.some(props.onClose) : Option.none()))]
        : [])
    ],
    [props.target, ...(props.open ? panel(h, props) : [])]
  )
