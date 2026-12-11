import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId } from "../../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../../kernel/Money.ts"
import { MoneyInput } from "../../../kernel/MoneyInput.ts"
import {
  Domain,
  DomainInput,
  Emoji,
  PayeeIcon,
  Placement,
  guessedSite,
  latestOf
} from "../../../features/transactions/View.ts"
import type { BudgetView, QuickPayee } from "../../../features/transactions/View.ts"
import { pickerGroups } from "../account/picker.ts"

const siteForm = Form.make({ site: DomainInput })

const amountOf = Schema.decodeUnknownOption(MoneyInput)

export const Direction = Schema.Literals(["outflow", "inflow"])

export type Direction = typeof Direction.Type

export const Picking = Schema.TaggedStruct("Picking", {
  query: Schema.String,
  editing: Schema.Boolean,
  iconFor: Schema.NullOr(PayeeId),
  site: Form.Text
})

export const Entering = Schema.TaggedStruct("Entering", {
  payee: Schema.String,
  amount: Schema.String,
  direction: Direction,
  category: Schema.String,
  choosing: Schema.NullOr(Schema.String),
  accountId: Schema.String,
  date: Schema.String,
  memo: Schema.String,
  cleared: Schema.Boolean,
  error: Schema.NullOr(Schema.String),
  saving: Schema.Boolean
})

export const Model = Schema.Union([Picking, Entering])

export type Model = typeof Model.Type

export const picking: Model = { _tag: "Picking", query: "", editing: false, iconFor: null, site: Form.blank }

export const Message = defineMessageUnion({
  Searched: { text: Schema.String },
  Chose: { payeeId: PayeeId },
  ChoseTyped: {},
  ToggledEditing: {},
  Pinned: { payeeId: PayeeId },
  Unpinned: { payeeId: PayeeId },
  EditedIcon: { payeeId: PayeeId },
  TypedSite: { text: Schema.String },
  LeftSite: {},
  UsedSite: {},
  UsedEmoji: { emoji: Schema.String },
  UsedDefault: {},
  ClosedIcon: {},
  FoundIcons: {},
  Closed: {},
  Back: {},
  TypedAmount: { text: Schema.String },
  ChoseDirection: { direction: Direction },
  ChoseAccount: { accountId: Schema.String },
  TypedDate: { text: Schema.String },
  TypedMemo: { text: Schema.String },
  ToggledCleared: {},
  OpenedCategories: {},
  ClosedCategories: {},
  SearchedCategories: { text: Schema.String },
  ChoseCategory: { key: Schema.String },
  ChoseFirstCategory: { orClose: Schema.Boolean },
  Saved: {},
  SaveLanded: {},
  SaveFailed: {},
  Focused: {}
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Record: {
    accountId: AccountId,
    date: Day,
    payee: Schema.String,
    placement: Placement,
    memo: Schema.String,
    amount: Milliunits,
    cleared: Schema.Boolean
  },
  Pin: { payeeId: PayeeId },
  Unpin: { payeeId: PayeeId },
  SetIcon: { payeeId: PayeeId, icon: Schema.NullOr(PayeeIcon) },
  FetchIcons: { domains: Schema.Array(Domain) },
  Close: {}
})

export type OutMessage = typeof OutMessage.Type

export type Context = {
  readonly budget: BudgetView
  readonly accountId: Option.Option<AccountId>
}

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const openAccounts = (context: Context) => context.budget.accounts.filter((account) => !account.closed)

const defaultAccount = (context: Context): string =>
  Option.getOrElse(context.accountId, () => openAccounts(context).find((account) => account.onBudget)?.id ?? "")

const usualOf = (context: Context, name: string) =>
  Option.getOrUndefined(
    latestOf(
      context.budget.transactions.filter((entry) => entry.payee === name && entry.assignment._tag !== "Transfer")
    )
  )

const categoryKeyOf = (assignment: BudgetView["transactions"][number]["assignment"] | undefined): string => {
  if (assignment?._tag === "Category") return `category:${assignment.categoryId}`

  if (assignment?._tag === "ReadyToAssign") return "ready"

  return ""
}

const entering = (context: Context, name: string): Model => {
  const usual = usualOf(context, name)
  const account = usual === undefined ? undefined : openAccounts(context).find((entry) => entry.id === usual.accountId)

  return {
    _tag: "Entering",
    payee: name,
    amount: "",
    direction: usual !== undefined && usual.amount > 0 ? "inflow" : "outflow",
    category: categoryKeyOf(usual?.assignment),
    choosing: null,
    accountId: account?.id ?? defaultAccount(context),
    date: context.budget.today,
    memo: "",
    cleared: context.budget.enteredCleared,
    error: null,
    saving: false
  }
}

const payeeById = (context: Context, payeeId: PayeeId): QuickPayee | undefined =>
  context.budget.payees.find((payee) => payee.id === payeeId)

const placementOf = (key: string): Option.Option<Placement> => {
  if (key === "ready") return Option.some({ _tag: "ReadyToAssign" })

  if (!key.startsWith("category:")) return Option.none()

  return Option.map(
    Schema.decodeOption(Placement)({ _tag: "Category", categoryId: key.slice(9) }),
    (placement) => placement
  )
}

type EnteringModel = Extract<Model, { readonly _tag: "Entering" }>

const refused = (model: EnteringModel, error: string): Return => ({ model: { ...model, error } })

const saved = (model: EnteringModel): Return => {
  if (model.saving) return { model }
  const amount = amountOf(model.amount)

  if (Option.isNone(amount)) return refused(model, "Enter an amount like 12.50")
  const placement = placementOf(model.category)

  if (Option.isNone(placement)) return refused(model, "Choose a category")

  if (model.accountId === "") return refused(model, "Choose an account")
  const date = Schema.decodeOption(Day)(model.date)

  if (Option.isNone(date)) return refused(model, "Choose a date")

  return {
    model: { ...model, saving: true },
    outMessage: OutMessage.Record({
      accountId: AccountId.make(model.accountId),
      date: date.value,
      payee: model.payee.trim(),
      placement: placement.value,
      memo: model.memo.trim(),
      amount: milliunits(model.direction === "outflow" ? 0 - amount.value : amount.value),
      cleared: model.cleared
    })
  }
}

const firstCategory = (context: Context, query: string): Option.Option<string> =>
  Option.fromNullishOr(
    pickerGroups(context.budget, query, { chosen: "", split: false, accounts: [] })[0]?.items[0]?.value
  )

const choseFirst = (
  model: Extract<Model, { readonly _tag: "Entering" }>,
  context: Context,
  orClose: boolean
): Return => {
  const query = model.choosing ?? ""

  if (query.trim() === "" && orClose) return { model: { ...model, choosing: null } }

  return Option.match(firstCategory(context, query), {
    onNone: () => ({ model: { ...model, choosing: orClose ? null : model.choosing } }),
    onSome: (key) => ({ model: { ...model, category: key, choosing: null, error: null } })
  })
}

const iconSite = (context: Context, payeeId: PayeeId): Form.Text => {
  const payee = payeeById(context, payeeId)

  if (payee?.icon?._tag === "Site") return Form.filled(payee.icon.domain)

  return Option.match(
    Option.flatMap(Option.fromNullishOr(payee), (found) => guessedSite(found.name)),
    {
      onNone: () => Form.blank,
      onSome: (domain) => Form.filled(domain)
    }
  )
}

const usedSite = (model: Extract<Model, { readonly _tag: "Picking" }>, payeeId: PayeeId): Return => {
  const checked = siteForm.submit(model)

  return Option.match(checked.values, {
    onNone: () => ({ model: { ...model, site: checked.draft.site } }),
    onSome: ({ site }) => ({
      model: { ...model, iconFor: null, site: Form.blank },
      outMessage: OutMessage.SetIcon({ payeeId, icon: { _tag: "Site", domain: site } })
    })
  })
}

export const missingSites = (budget: BudgetView): ReadonlyArray<Domain> => {
  const kept = budget.siteIcons.map((icon) => icon.domain)

  return [
    ...new Set(
      budget.payees.flatMap((payee) => {
        if (payee.icon?._tag === "Emoji") return []

        if (payee.icon?._tag === "Site") return [payee.icon.domain]

        return Option.toArray(guessedSite(payee.name))
      })
    )
  ].filter((domain) => !kept.includes(domain))
}

const pickingUpdate = (
  model: Extract<Model, { readonly _tag: "Picking" }>,
  message: Message,
  context: Context
): Return => {
  const editingIcon = model.iconFor

  return Message.match(message, {
    Searched: ({ text }) => ({ model: { ...model, query: text } }),
    Chose: ({ payeeId }) => {
      const payee = payeeById(context, payeeId)

      return payee === undefined ? { model } : { model: entering(context, payee.name) }
    },
    ChoseTyped: () => (model.query.trim() === "" ? { model } : { model: entering(context, model.query.trim()) }),
    ToggledEditing: () => ({ model: { ...model, editing: !model.editing } }),
    Pinned: ({ payeeId }) => ({ model, outMessage: OutMessage.Pin({ payeeId }) }),
    Unpinned: ({ payeeId }) => ({ model, outMessage: OutMessage.Unpin({ payeeId }) }),
    EditedIcon: ({ payeeId }) => ({ model: { ...model, iconFor: payeeId, site: iconSite(context, payeeId) } }),
    TypedSite: ({ text }) => ({ model: siteForm.edit(model, "site", text) }),
    LeftSite: () => ({ model: siteForm.leave(model, "site") }),
    UsedSite: () => (editingIcon === null ? { model } : usedSite(model, editingIcon)),
    UsedEmoji: ({ emoji }) =>
      editingIcon === null
        ? { model }
        : {
            model: { ...model, iconFor: null },
            outMessage: OutMessage.SetIcon({ payeeId: editingIcon, icon: { _tag: "Emoji", emoji: Emoji.make(emoji) } })
          },
    UsedDefault: () =>
      editingIcon === null
        ? { model }
        : { model: { ...model, iconFor: null }, outMessage: OutMessage.SetIcon({ payeeId: editingIcon, icon: null }) },
    ClosedIcon: () => ({ model: { ...model, iconFor: null, site: Form.blank } }),
    FoundIcons: () => ({ model, outMessage: OutMessage.FetchIcons({ domains: missingSites(context.budget) }) }),
    Closed: () => ({ model, outMessage: OutMessage.Close() }),
    Back: () => ({ model, outMessage: OutMessage.Close() }),
    TypedAmount: () => ({ model }),
    ChoseDirection: () => ({ model }),
    ChoseAccount: () => ({ model }),
    TypedDate: () => ({ model }),
    TypedMemo: () => ({ model }),
    ToggledCleared: () => ({ model }),
    OpenedCategories: () => ({ model }),
    ClosedCategories: () => ({ model }),
    SearchedCategories: () => ({ model }),
    ChoseCategory: () => ({ model }),
    ChoseFirstCategory: () => ({ model }),
    Saved: () => ({ model }),
    SaveLanded: () => ({ model }),
    SaveFailed: () => ({ model }),
    Focused: () => ({ model })
  })
}

const typedAmount = (text: string): string => text.replaceAll(/[^0-9.,$]/g, "")

const enteringUpdate = (
  model: Extract<Model, { readonly _tag: "Entering" }>,
  message: Message,
  context: Context
): Return =>
  Message.match(message, {
    Searched: () => ({ model }),
    Chose: () => ({ model }),
    ChoseTyped: () => ({ model }),
    ToggledEditing: () => ({ model }),
    Pinned: () => ({ model }),
    Unpinned: () => ({ model }),
    EditedIcon: () => ({ model }),
    TypedSite: () => ({ model }),
    LeftSite: () => ({ model }),
    UsedSite: () => ({ model }),
    UsedEmoji: () => ({ model }),
    UsedDefault: () => ({ model }),
    ClosedIcon: () => ({ model }),
    FoundIcons: () => ({ model }),
    Closed: () => ({ model, outMessage: OutMessage.Close() }),
    Back: () => ({ model: picking }),
    TypedAmount: ({ text }) => ({ model: { ...model, amount: typedAmount(text), error: null } }),
    ChoseDirection: ({ direction }) => ({ model: { ...model, direction } }),
    ChoseAccount: ({ accountId }) => ({ model: { ...model, accountId, error: null } }),
    TypedDate: ({ text }) => ({ model: { ...model, date: text, error: null } }),
    TypedMemo: ({ text }) => ({ model: { ...model, memo: text } }),
    ToggledCleared: () => ({ model: { ...model, cleared: !model.cleared } }),
    OpenedCategories: () => ({ model: { ...model, choosing: "" } }),
    ClosedCategories: () => ({ model: { ...model, choosing: null } }),
    SearchedCategories: ({ text }) => ({ model: { ...model, choosing: text } }),
    ChoseCategory: ({ key }) => ({ model: { ...model, category: key, choosing: null, error: null } }),
    ChoseFirstCategory: ({ orClose }) => choseFirst(model, context, orClose),
    Saved: () => saved(model),
    SaveLanded: () => (model.saving ? { model, outMessage: OutMessage.Close() } : { model }),
    SaveFailed: () => ({ model: { ...model, saving: false } }),
    Focused: () => ({ model })
  })

export const update = (model: Model, message: Message, context: Context): Return =>
  model._tag === "Picking" ? pickingUpdate(model, message, context) : enteringUpdate(model, message, context)
