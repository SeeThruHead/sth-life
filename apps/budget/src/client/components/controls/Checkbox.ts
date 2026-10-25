import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"

export type Checked = "all" | "some" | "none"

const styles = stylex.create({
  box: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "16px",
    height: "16px",
    padding: 0,
    flexShrink: 0,
    borderRadius: "5px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.inkFaint,
    backgroundColor: colors.raised,
    color: colors.accentInk,
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "2px" }
  },
  on: { backgroundColor: colors.accent, borderColor: colors.accent }
})

const ariaChecked = (checked: Checked): boolean | "mixed" => (checked === "some" ? "mixed" : checked === "all")

export type CheckboxProps<M> = { readonly label: string; readonly checked: Checked; readonly onToggle: M }

export const Checkbox = <M>(h: HtmlBuilder<M>, props: CheckboxProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.box, props.checked !== "none" && styles.on),
      h.Type("button"),
      h.Role("checkbox"),
      h.AriaLabel(props.label),
      h.AriaChecked(ariaChecked(props.checked)),
      h.OnClick(props.onToggle, { propagation: "Stop" })
    ],
    props.checked === "none"
      ? []
      : [Icon(h, { name: props.checked === "all" ? "check" : "minus", size: 12, stroke: 3 })]
  )
