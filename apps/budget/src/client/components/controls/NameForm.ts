import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "./SmallButton.ts"
import { InlineInput } from "./InlineInput.ts"

const styles = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: "10px" },
  error: { margin: 0, marginTop: "-4px", fontSize: "12px", color: colors.clay },
  actions: { display: "flex", justifyContent: "flex-end", gap: "6px" }
})

export type NameFormProps<M> = {
  readonly label: string
  readonly placeholder: string
  readonly text: string
  readonly errors: ReadonlyArray<string>
  readonly onInput: (text: string) => M
  readonly saving: boolean
  readonly onSave: M
  readonly onCancel: M
  readonly focus: MountAction<M>
}

export const NameForm = <M>(h: HtmlBuilder<M>, props: NameFormProps<M>): Html =>
  h.div(sx(h, styles.form), [
    InlineInput(h, {
      label: props.label,
      value: props.text,
      placeholder: props.placeholder,
      invalid: props.errors.length > 0,
      onInput: props.onInput,
      onSave: props.onSave,
      onCancel: props.onCancel,
      blurSaves: false,
      focus: props.focus
    }),
    ...props.errors.map((text) => h.p([...sx(h, styles.error), h.Role("alert")], [text])),
    h.div(sx(h, styles.actions), [
      SmallButton(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" }),
      SmallButton(h, {
        label: props.saving ? "Saving…" : "Save",
        onPress: props.onSave,
        tone: "primary",
        disabled: props.saving
      })
    ])
  ])
