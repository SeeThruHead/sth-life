import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  input: {
    width: "100%",
    height: "30px",
    boxSizing: "border-box",
    paddingInline: "8px",
    borderRadius: "8px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.accent,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "14px",
    outline: "none",
    fontVariantNumeric: "tabular-nums",
    "::placeholder": { color: colors.inkFaint }
  },
  money: { textAlign: "right" },
  invalid: { borderColor: colors.clay }
})

export type InlineInputProps<M> = {
  readonly label: string
  readonly value: string
  readonly placeholder: string
  readonly money?: boolean
  readonly invalid?: boolean
  readonly onInput: (value: string) => M
  readonly onSave: M
  readonly onCancel: M
  readonly blurSaves?: boolean
  readonly focus: MountAction<M>
}

export const InlineInput = <M>(h: HtmlBuilder<M>, props: InlineInputProps<M>): Html =>
  h.input([
    ...sx(h, styles.input, props.money === true && styles.money, props.invalid === true && styles.invalid),
    h.AriaLabel(props.label),
    ...(props.invalid === true ? [h.AriaInvalid(true)] : []),
    h.Value(props.value),
    h.Placeholder(props.placeholder),
    h.OnInput(props.onInput),
    ...(props.blurSaves === false ? [] : [h.OnBlur(props.onSave)]),
    h.OnKeyDownPreventDefault((key) => {
      if (key === "Enter") return Option.some(props.onSave)

      return key === "Escape" ? Option.some(props.onCancel) : Option.none()
    }),
    h.OnMount(props.focus)
  ])
