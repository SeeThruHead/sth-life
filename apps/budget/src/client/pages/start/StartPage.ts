import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { Form } from "@sth-life/framework/client/components/layout/Form.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly ui: Model }

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Centered(h, {
    title: "Start your budget",
    children: [
      Form(h, {
        label: "Start your budget",
        onSubmit: Message.Submitted(),
        children: [
          TextField(h, {
            label: "Budget name",
            inputLabel: "Budget name",
            field: props.ui.name,
            placeholder: "Household",
            onChange: (name) => Message.ChangedName({ name }),
            onLeave: Message.LeftName()
          }),
          Button(h, {
            label: props.ui.creating ? "Creating…" : "Create budget",
            onPress: Message.Submitted(),
            submit: true
          })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)
