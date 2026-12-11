import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { BudgetName, BudgetNameInput } from "../../../domains/configuration/Budget.ts"
import { YnabTokenInput } from "../../../domains/ynab/Plan.ts"

const startForm = Form.make({ name: BudgetNameInput })

const ynabForm = Form.make({ ynabToken: YnabTokenInput })

export const Model = Schema.Struct({
  name: Form.Text,
  creating: Schema.Boolean,
  ynabToken: Form.Text,
  ynabWorking: Schema.Boolean
})

export type Model = typeof Model.Type

export const initial: Model = { ...startForm.blank, ...ynabForm.blank, creating: false, ynabWorking: false }

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  LeftName: {},
  Submitted: {},
  Settled: {},
  ChangedYnabToken: { token: Schema.String },
  LeftYnabToken: {},
  PressedConnectYnab: {},
  PressedStartCopy: {}
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  CreateBudget: { name: BudgetName },
  ConnectYnab: { token: Schema.String },
  StartYnabCopy: {}
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const submitted = (model: Model): Return => {
  const checked = startForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ name }) => ({ model: { ...model, creating: true }, outMessage: OutMessage.CreateBudget({ name }) })
  })
}

const connectYnab = (model: Model): Return => {
  const checked = ynabForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ ynabToken }) => ({
      model: { ...model, ...ynabForm.blank, ynabWorking: true },
      outMessage: OutMessage.ConnectYnab({ token: ynabToken })
    })
  })
}

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    ChangedName: ({ name }) => ({ model: startForm.edit(model, "name", name) }),
    LeftName: () => ({ model: startForm.leave(model, "name") }),
    Submitted: () => submitted(model),
    Settled: () => ({ model: { ...model, creating: false, ynabWorking: false } }),
    ChangedYnabToken: ({ token }) => ({ model: ynabForm.edit(model, "ynabToken", token) }),
    LeftYnabToken: () => ({ model: ynabForm.leave(model, "ynabToken") }),
    PressedConnectYnab: () => connectYnab(model),
    PressedStartCopy: () => ({ model: { ...model, ynabWorking: true }, outMessage: OutMessage.StartYnabCopy() })
  })
