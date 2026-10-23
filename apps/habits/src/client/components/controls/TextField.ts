import type { Html, HtmlBuilder } from "foldkit/html"
import * as Form from "@sth-life/framework/Form.ts"
import { Stack } from "../layout/Stack.ts"
import { Field, FieldError } from "./Field.ts"
import { TextInput } from "./TextInput.ts"

export type TextControlProps<M> = {
  readonly inputLabel: string
  readonly field: Form.Text
  readonly placeholder: string
  readonly onChange: (value: string) => M
  readonly onLeave: M
  readonly type?: "text" | "date" | "password"
  readonly autocomplete?: "current-password" | "new-password" | "username" | "name"
  readonly action?: Html
}

const input = <M>(h: HtmlBuilder<M>, props: TextControlProps<M>): Html =>
  TextInput(h, {
    label: props.inputLabel,
    value: props.field.value,
    placeholder: props.placeholder,
    onChange: props.onChange,
    onLeave: props.onLeave,
    invalid: props.field._tag === "Invalid",
    ...(props.type === undefined ? {} : { type: props.type }),
    ...(props.autocomplete === undefined ? {} : { autocomplete: props.autocomplete })
  })

export const TextControl = <M>(h: HtmlBuilder<M>, props: TextControlProps<M>): ReadonlyArray<Html> => [
  props.action === undefined
    ? input(h, props)
    : Stack(h, { direction: "row", children: [input(h, props), props.action] }),
  ...Form.errors(props.field).map((text) => FieldError(h, { text }))
]

export type TextFieldProps<M> = TextControlProps<M> & { readonly label: string }

export const TextField = <M>(h: HtmlBuilder<M>, props: TextFieldProps<M>): Html =>
  Field(h, { label: props.label, children: TextControl(h, props) })
