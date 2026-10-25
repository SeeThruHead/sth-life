import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"

const styles = stylex.create({
  button: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "30px",
    paddingInline: "12px",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer",
    whiteSpace: "nowrap",
    ":disabled": { opacity: 0.45, cursor: "default" },
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "2px" }
  },
  primary: { backgroundColor: colors.accent, color: colors.accentInk },
  quiet: {
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: colors.inkSoft
  },
  link: {
    backgroundColor: { default: "transparent", ":hover": `color-mix(in srgb, ${colors.accent} 10%, transparent)` },
    color: colors.accent
  },
  danger: {
    backgroundColor: `color-mix(in srgb, ${colors.clay} 14%, transparent)`,
    color: colors.clay
  },
  icon: { width: "30px", paddingInline: 0, justifyContent: "center" }
})

export type SmallButtonProps<M> = {
  readonly label: string
  readonly onPress: M
  readonly tone: "primary" | "quiet" | "link" | "danger"
  readonly icon?: IconName
  readonly iconOnly?: boolean
  readonly disabled?: boolean
  readonly title?: string
}

export const SmallButton = <M>(h: HtmlBuilder<M>, props: SmallButtonProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.button, styles[props.tone], props.iconOnly === true && styles.icon),
      h.Type("button"),
      ...(props.iconOnly === true ? [h.AriaLabel(props.label)] : []),
      ...(props.title === undefined ? [] : [h.Title(props.title)]),
      ...(props.disabled === true ? [h.Disabled(true)] : [h.OnClick(props.onPress)])
    ],
    [
      ...(props.icon === undefined ? [] : [Icon(h, { name: props.icon, size: 15 })]),
      ...(props.iconOnly === true ? [] : [props.label])
    ]
  )
