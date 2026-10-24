import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Field, FieldError } from "@sth-life/framework/client/components/controls/Field.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { Form } from "@sth-life/framework/client/components/layout/Form.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly ui: Model; readonly look: Look }

const signUpFields = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> =>
  props.ui.mode === "signup"
    ? [
        TextField(h, {
          label: "Your name",
          inputLabel: "Your name",
          field: props.ui.displayName,
          placeholder: "Shane",
          autocomplete: "name",
          onChange: (value) => Message.ChangedDisplayName({ value }),
          onLeave: Message.LeftDisplayName()
        })
      ]
    : []

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Centered(h, {
    title: "Wish Farm",
    children: [
      Form(h, {
        label: props.ui.mode === "signup" ? "Create an account" : "Log in",
        onSubmit: Message.Submitted(),
        children: [
          Field(h, {
            children: [
              Segmented(h, {
                look: props.look,
                label: "Log in or sign up",
                wide: true,
                options: [
                  { value: "login", label: "Log in" },
                  { value: "signup", label: "Sign up" }
                ],
                selected: props.ui.mode,
                onChoose: (mode) => Message.ChoseMode({ mode })
              })
            ]
          }),
          ...signUpFields(h, props),
          TextField(h, {
            label: "Username",
            inputLabel: "Username",
            field: props.ui.username,
            placeholder: "shane",
            autocomplete: "username",
            onChange: (value) => Message.ChangedUsername({ value }),
            onLeave: Message.LeftUsername()
          }),
          TextField(h, {
            label: "Password",
            inputLabel: "Password",
            field: props.ui.password,
            placeholder: "",
            type: "password",
            autocomplete: props.ui.mode === "signup" ? "new-password" : "current-password",
            onChange: (value) => Message.ChangedPassword({ value }),
            onLeave: Message.LeftPassword()
          }),
          ...Option.match(props.ui.failure, { onNone: () => [], onSome: (text) => [FieldError(h, { text })] }),
          Button(h, { label: "Continue", onPress: Message.Submitted(), submit: true })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)
