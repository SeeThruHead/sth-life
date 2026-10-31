import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type * as Form from "@sth-life/framework/Form.ts"
import { Field } from "@sth-life/framework/client/components/controls/Field.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { selectLook } from "@sth-life/framework/client/components/controls/Select.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { SmallButton } from "../controls/SmallButton.ts"

const styles = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: "4px" },
  submit: { display: "flex", flexDirection: "column", marginTop: "10px" },
  select: {
    width: "100%",
    minHeight: "40px",
    paddingInline: "12px",
    borderRadius: "12px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    font: "inherit"
  }
})

export type AddAccountFormProps<M> = {
  readonly name: Form.Text
  readonly balance: Form.Text
  readonly type: string
  readonly types: ReadonlyArray<readonly [string, string]>
  readonly onType: (value: string) => M
  readonly onName: (text: string) => M
  readonly onLeaveName: M
  readonly onBalance: (text: string) => M
  readonly onLeaveBalance: M
  readonly onSubmit: M
}

export const AddAccountForm = <M>(h: HtmlBuilder<M>, props: AddAccountFormProps<M>): Html =>
  h.div(sx(h, styles.form), [
    TextField(h, {
      label: "Account name",
      inputLabel: "Account name",
      field: props.name,
      placeholder: "e.g. Main Checking",
      onChange: props.onName,
      onLeave: props.onLeaveName
    }),
    Field(h, {
      label: "Account type",
      children: [
        h.select(
          [...sx(h, styles.select, selectLook.chevron), h.AriaLabel("Account type"), h.OnChange(props.onType)],
          props.types.map(([value, label]) => h.option([h.Value(value), h.Selected(value === props.type)], [label]))
        )
      ]
    }),
    TextField(h, {
      label: "Current balance",
      inputLabel: "Current balance",
      field: props.balance,
      placeholder: "0.00",
      onChange: props.onBalance,
      onLeave: props.onLeaveBalance
    }),
    h.div(sx(h, styles.submit), [SmallButton(h, { label: "Add Account", tone: "primary", onPress: props.onSubmit })])
  ])
