import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  input: {
    appearance: "none",
    width: "100%",
    boxSizing: "border-box",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: shape.radiusRow,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "17px",
    fontWeight: 600,
    paddingBlock: "12px",
    paddingInline: "14px",
    outline: "none",
    ":focus": { borderColor: colors.accent }
  },
  invalid: { borderColor: colors.clay, ":focus": { borderColor: colors.clay } }
})

export type TextInputProps<M> = {
  readonly label: string
  readonly value: string
  readonly placeholder: string
  readonly onChange: (value: string) => M
  readonly onLeave?: M
  readonly invalid?: boolean
  readonly type?: "text" | "password" | "date"
  readonly autocomplete?: "current-password" | "new-password" | "username" | "name"
}

export const TextInput = <M>(h: HtmlBuilder<M>, props: TextInputProps<M>): Html =>
  h.input([
    ...sx(h, styles.input, props.invalid === true && styles.invalid),
    h.AriaLabel(props.label),
    ...(props.type === undefined ? [] : [h.Type(props.type)]),
    ...(props.autocomplete === undefined ? [] : [h.Autocomplete(props.autocomplete)]),
    ...(props.invalid === true ? [h.AriaInvalid(true)] : []),
    h.Value(props.value),
    h.Placeholder(props.placeholder),
    h.OnInput(props.onChange),
    ...(props.onLeave === undefined ? [] : [h.OnBlur(props.onLeave)])
  ])
