import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 40,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(30, 24, 18, 0.35)"
  },
  backdrop: { position: "absolute", inset: 0 },
  card: {
    position: "relative",
    width: "min(440px, calc(100vw - 32px))",
    padding: "20px",
    boxSizing: "border-box",
    borderRadius: shape.radiusCard,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: shape.fontBody,
    boxShadow: "0 24px 60px rgba(40, 30, 20, 0.25)"
  },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" },
  title: { margin: 0, fontFamily: shape.fontDisplay, fontSize: "19px", fontWeight: shape.displayWeight },
  close: {
    display: "inline-flex",
    padding: "4px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.inkSoft,
    cursor: "pointer"
  }
})

export type ModalProps<M> = {
  readonly title: string
  readonly onClose: M
  readonly focus: MountAction<M>
  readonly children: ReadonlyArray<Html>
}

export const Modal = <M>(h: HtmlBuilder<M>, props: ModalProps<M>): Html =>
  h.div(
    [
      ...sx(h, styles.overlay),
      h.OnKeyDownPreventDefault((key: string) => (key === "Escape" ? Option.some(props.onClose) : Option.none()))
    ],
    [
      h.div([...sx(h, styles.backdrop), h.DataAttribute("backdrop", ""), h.OnClick(props.onClose)], []),
      h.div(
        [...sx(h, styles.card), h.Role("dialog"), h.AriaModal(true), h.AriaLabel(props.title), h.OnMount(props.focus)],
        [
          h.div(sx(h, styles.head), [
            h.h2(sx(h, styles.title), [props.title]),
            h.button(
              [...sx(h, styles.close), h.Type("button"), h.AriaLabel("Close"), h.OnClick(props.onClose)],
              [Icon(h, { name: "x", size: 18 })]
            )
          ]),
          ...props.children
        ]
      )
    ]
  )
