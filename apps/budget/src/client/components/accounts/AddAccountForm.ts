import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type * as Form from "@sth-life/framework/Form.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { SmallButton } from "../controls/SmallButton.ts"

const styles = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: "4px" },
  submit: { display: "flex", flexDirection: "column", marginTop: "10px" }
})

export type AddAccountFormProps<M> = {
  readonly name: Form.Text
  readonly balance: Form.Text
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
