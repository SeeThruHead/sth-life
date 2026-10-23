import type { Html, HtmlBuilder } from "foldkit/html"
import * as Form from "@sth-life/framework/Form.ts"
import { Field, FieldError } from "./Field.ts"
import { TextInput } from "./TextInput.ts"

export type TextFieldProps<M> = {
  readonly label: string
  readonly inputLabel: string
  readonly field: Form.Text
  readonly placeholder: string
  readonly onChange: (value: string) => M
  readonly onLeave: M
  readonly type?: "text" | "date"
}

export const TextField = <M>(h: HtmlBuilder<M>, props: TextFieldProps<M>): Html =>
  Field(h, {
    label: props.label,
    children: [
      TextInput(h, {
        label: props.inputLabel,
        value: props.field.value,
        placeholder: props.placeholder,
        onChange: props.onChange,
        onLeave: props.onLeave,
        invalid: props.field._tag === "Invalid",
        ...(props.type === undefined ? {} : { type: props.type })
      }),
      ...Form.errors(props.field).map((text) => FieldError(h, { text }))
    ]
  })
