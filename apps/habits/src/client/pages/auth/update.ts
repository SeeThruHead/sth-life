import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { DisplayNameInput, Password, UsernameInput } from "@sth-life/framework/identity/Account.ts"

export const Mode = Schema.Literals(["login", "signup"])
export type Mode = typeof Mode.Type

const logInForm = Form.make({ username: UsernameInput, password: Password })

const signUpForm = Form.make({ displayName: DisplayNameInput, username: UsernameInput, password: Password })

export const Model = Schema.Struct({
  mode: Mode,
  username: Form.Text,
  password: Form.Text,
  displayName: Form.Text,
  failure: Schema.Option(Schema.String),
  busy: Schema.Boolean
})
export type Model = typeof Model.Type

export const initial: Model = {
  ...signUpForm.blank,
  mode: "login",
  failure: Option.none(),
  busy: false
}

export const Message = defineMessageUnion({
  ChoseMode: { mode: Mode },
  ChangedUsername: { value: Schema.String },
  LeftUsername: {},
  ChangedPassword: { value: Schema.String },
  LeftPassword: {},
  ChangedDisplayName: { value: Schema.String },
  LeftDisplayName: {},
  Submitted: {},
  Failed: { error: Schema.String }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Submit: { mode: Mode, username: Schema.String, password: Schema.String, displayName: Schema.String }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

type Credentials = { readonly username: string; readonly password: string; readonly displayName: string }

const sending = (model: Model, values: Credentials): Return => ({
  model: { ...model, failure: Option.none(), busy: true },
  outMessage: OutMessage.Submit({ mode: model.mode, ...values })
})

const submitted = (model: Model): Return => {
  if (model.mode === "login") {
    const checked = logInForm.submit(model)

    return Option.match(checked.values, {
      onNone: () => ({ model: checked.draft }),
      onSome: (values) => sending(checked.draft, { ...values, displayName: "" })
    })
  }
  const checked = signUpForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: (values) => sending(checked.draft, values)
  })
}

const changed = (model: Model): Return => ({ model: { ...model, failure: Option.none() } })

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    ChoseMode: ({ mode }) => changed({ ...model, mode }),
    ChangedUsername: ({ value }) => changed(signUpForm.edit(model, "username", value)),
    LeftUsername: () => ({ model: signUpForm.leave(model, "username") }),
    ChangedPassword: ({ value }) => changed(signUpForm.edit(model, "password", value)),
    LeftPassword: () => ({ model: signUpForm.leave(model, "password") }),
    ChangedDisplayName: ({ value }) => changed(signUpForm.edit(model, "displayName", value)),
    LeftDisplayName: () => ({ model: signUpForm.leave(model, "displayName") }),
    Submitted: () => (model.busy ? { model } : submitted(model)),
    Failed: ({ error }) => ({ model: { ...model, busy: false, failure: Option.some(error) } })
  })
