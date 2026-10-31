import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { BudgetName, BudgetNameInput } from "../../../domains/configuration/Budget.ts"

const startForm = Form.make({ name: BudgetNameInput })

export const Model = Schema.Struct({ name: Form.Text, creating: Schema.Boolean })
export type Model = typeof Model.Type

export const initial: Model = { ...startForm.blank, creating: false }

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  LeftName: {},
  Submitted: {},
  Settled: {}
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({ CreateBudget: { name: BudgetName } })
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const submitted = (model: Model): Return => {
  const checked = startForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: checked.draft }),
    onSome: ({ name }) => ({ model: { ...model, creating: true }, outMessage: OutMessage.CreateBudget({ name }) })
  })
}

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    ChangedName: ({ name }) => ({ model: startForm.edit(model, "name", name) }),
    LeftName: () => ({ model: startForm.leave(model, "name") }),
    Submitted: () => submitted(model),
    Settled: () => ({ model: { ...model, creating: false } })
  })
