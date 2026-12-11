import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { AccountName, AccountNameInput, AccountType } from "../../../domains/configuration/Account.ts"
import { AccountId, BudgetId } from "../../../kernel/Ids.ts"
import { Milliunits } from "../../../kernel/Money.ts"
import { SignedMoneyInput } from "../../../kernel/MoneyInput.ts"

const accountForm = Form.make({ name: AccountNameInput, balance: SignedMoneyInput })

export const Destination = Schema.Union([
  Schema.TaggedStruct("Budget", {}),
  Schema.TaggedStruct("Accounts", {}),
  Schema.TaggedStruct("AccountList", {}),
  Schema.TaggedStruct("Account", { accountId: AccountId }),
  Schema.TaggedStruct("Settings", {}),
  Schema.TaggedStruct("Reports", {})
])

export type Destination = typeof Destination.Type

export const AccountGroup = Schema.Literals(["cash", "tracking", "closed"])

export type AccountGroup = typeof AccountGroup.Type

export const NewAccount = Schema.Struct({ name: Form.Text, balance: Form.Text, type: AccountType })

export type NewAccount = typeof NewAccount.Type

export const Model = Schema.Struct({
  collapsed: Schema.Array(AccountGroup),
  adding: Schema.Option(NewAccount),
  switching: Schema.Boolean
})

export type Model = typeof Model.Type

export const initial: Model = { collapsed: [], adding: Option.none(), switching: false }

export const Message = defineMessageUnion({
  Chose: { destination: Destination },
  ToggledGroup: { group: AccountGroup },
  OpenedAddAccount: {},
  ClosedAddAccount: {},
  ChangedName: { text: Schema.String },
  LeftName: {},
  ChangedBalance: { text: Schema.String },
  LeftBalance: {},
  ChoseType: { type: AccountType },
  SubmittedAccount: {},
  Focused: {},
  ToggledSwitcher: {},
  ChoseBudget: { budgetId: BudgetId },
  PressedNewBudget: {}
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Navigate: { destination: Destination },
  AddAccount: { name: AccountName, balance: Milliunits, type: AccountType },
  OpenBudget: { budgetId: BudgetId },
  NewBudget: {}
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const blank: NewAccount = { name: Form.blank, balance: Form.blank, type: "checking" }

const editing = (model: Model, change: (draft: NewAccount) => NewAccount): Return => ({
  model: { ...model, adding: Option.map(model.adding, change) }
})

const submitted = (model: Model): Return =>
  Option.match(model.adding, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = accountForm.submit(draft)

      return Option.match(checked.values, {
        onNone: () => ({ model: { ...model, adding: Option.some(checked.draft) } }),
        onSome: ({ name, balance }) => ({
          model: { ...model, adding: Option.none() },
          outMessage: OutMessage.AddAccount({ name, balance, type: draft.type })
        })
      })
    }
  })

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Chose: ({ destination }) => ({ model, outMessage: OutMessage.Navigate({ destination }) }),
    ToggledGroup: ({ group }) => ({
      model: {
        ...model,
        collapsed: model.collapsed.includes(group)
          ? model.collapsed.filter((entry) => entry !== group)
          : [...model.collapsed, group]
      }
    }),
    OpenedAddAccount: () => ({ model: { ...model, adding: Option.some(blank) } }),
    ClosedAddAccount: () => ({ model: { ...model, adding: Option.none() } }),
    ChangedName: ({ text }) => editing(model, (draft) => accountForm.edit(draft, "name", text)),
    LeftName: () => editing(model, (draft) => accountForm.leave(draft, "name")),
    ChangedBalance: ({ text }) => editing(model, (draft) => accountForm.edit(draft, "balance", text)),
    LeftBalance: () => editing(model, (draft) => accountForm.leave(draft, "balance")),
    ChoseType: ({ type }) => editing(model, (draft) => ({ ...draft, type })),
    SubmittedAccount: () => submitted(model),
    Focused: () => ({ model }),
    ToggledSwitcher: () => ({ model: { ...model, switching: !model.switching } }),
    ChoseBudget: ({ budgetId }) => ({
      model: { ...model, switching: false },
      outMessage: OutMessage.OpenBudget({ budgetId })
    }),
    PressedNewBudget: () => ({ model: { ...model, switching: false }, outMessage: OutMessage.NewBudget() })
  })
