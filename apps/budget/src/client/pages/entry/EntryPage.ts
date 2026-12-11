import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { hueOf, initials, lookOf, searchedPayees, tilesOf } from "../../../features/transactions/View.ts"
import type { BudgetView, QuickPayee, Tile } from "../../../features/transactions/View.ts"
import { PayeeId } from "../../../kernel/Ids.ts"
import type { AccountId } from "../../../kernel/Ids.ts"
import { IconEditor, QuickEntryForm, QuickEntryGrid } from "../../components/entry/QuickEntry.ts"
import type { Look, TileView } from "../../components/entry/QuickEntry.ts"
import { pickerGroups, shownCategory } from "../account/picker.ts"
import { FocusField } from "./mounts.ts"
import { Message, missingSites } from "./update.ts"
import type { Model } from "./update.ts"

export type EntryPageProps = {
  readonly ui: Model
  readonly budget: BudgetView
  readonly accountId: Option.Option<AccountId>
}

type Picking = Extract<Model, { readonly _tag: "Picking" }>

type Entering = Extract<Model, { readonly _tag: "Entering" }>

const notPayees = ["Starting Balance", "Reconciliation Balance Adjustment"]

const emojis = [
  "🛒",
  "☕",
  "🍔",
  "🍕",
  "⛽",
  "🚗",
  "🚌",
  "🏠",
  "💡",
  "📱",
  "🎬",
  "🎮",
  "📚",
  "💊",
  "🐶",
  "🎁",
  "✈️",
  "💰"
]

const payees = (budget: BudgetView): ReadonlyArray<QuickPayee> =>
  budget.payees.filter((payee) => !notPayees.includes(payee.name))

const usualText = (budget: BudgetView, tile: Tile): string =>
  Option.match(tile.usual, {
    onNone: () => "",
    onSome: (usual) => {
      if (usual.assignment._tag === "Category") return shownCategory(budget, `category:${usual.assignment.categoryId}`)

      return usual.assignment._tag === "ReadyToAssign" ? "Income" : ""
    }
  })

const viewOf = (budget: BudgetView, payee: QuickPayee, usual: string): TileView => ({
  id: payee.id,
  name: payee.name,
  look: lookOf(payee, budget.siteIcons),
  pinned: payee.pinned !== null,
  usual
})

const lookFor = (budget: BudgetView, name: string): Look => {
  const payee = budget.payees.find((entry) => entry.name === name)

  return payee === undefined
    ? { _tag: "Initials", letters: initials(name), hue: hueOf(name) }
    : lookOf(payee, budget.siteIcons)
}

const shownTiles = (budget: BudgetView, model: Picking): ReadonlyArray<TileView> => {
  const tiles = tilesOf(payees(budget), budget.transactions, budget.today, [])
  const views = tiles.map((tile) => viewOf(budget, tile.payee, usualText(budget, tile)))

  if (!model.editing) return views

  return [
    ...views,
    ...payees(budget)
      .filter((payee) => !tiles.some((tile) => tile.payee.id === payee.id))
      .map((payee) => viewOf(budget, payee, ""))
  ]
}

const payeeId = (id: string) => PayeeId.make(id)

const grid = (props: EntryPageProps, h: HtmlBuilder<Message>, model: Picking): Html =>
  QuickEntryGrid(h, {
    query: model.query,
    tiles: shownTiles(props.budget, model),
    matches: searchedPayees(payees(props.budget), model.query).map((payee) => viewOf(props.budget, payee, "")),
    editing: model.editing,
    missingIcons: missingSites(props.budget).length,
    messages: {
      search: (text) => Message.Searched({ text }),
      choose: (id) => Message.Chose({ payeeId: payeeId(id) }),
      chooseTyped: Message.ChoseTyped(),
      toggleEditing: Message.ToggledEditing(),
      pin: (id) => Message.Pinned({ payeeId: payeeId(id) }),
      unpin: (id) => Message.Unpinned({ payeeId: payeeId(id) }),
      editIcon: (id) => Message.EditedIcon({ payeeId: payeeId(id) }),
      findIcons: Message.FoundIcons(),
      close: Message.Closed(),
      focus: FocusField()
    }
  })

const iconEditor = (props: EntryPageProps, h: HtmlBuilder<Message>, model: Picking, payee: QuickPayee): Html =>
  IconEditor(h, {
    name: payee.name,
    look: lookOf(payee, props.budget.siteIcons),
    site: model.site,
    emojis,
    messages: {
      site: (text) => Message.TypedSite({ text }),
      leaveSite: Message.LeftSite(),
      useSite: Message.UsedSite(),
      emoji: (emoji) => Message.UsedEmoji({ emoji }),
      useDefault: Message.UsedDefault(),
      close: Message.ClosedIcon()
    }
  })

const form = (props: EntryPageProps, h: HtmlBuilder<Message>, model: Entering): Html =>
  QuickEntryForm(h, {
    payee: model.payee,
    look: lookFor(props.budget, model.payee),
    amount: model.amount,
    direction: model.direction,
    picker: {
      listId: "entry-categories",
      label: "Category",
      shown: shownCategory(props.budget, model.category),
      chosen: model.category,
      open: model.choosing !== null,
      full: true,
      query: model.choosing ?? "",
      groups: pickerGroups(props.budget, model.choosing ?? "", { chosen: model.category, split: false, accounts: [] }),
      onOpen: Message.OpenedCategories(),
      onClose: Message.ClosedCategories(),
      onSearch: (text) => Message.SearchedCategories({ text }),
      onChoose: (key) => Message.ChoseCategory({ key }),
      chooseFirst: (orClose) => Message.ChoseFirstCategory({ orClose }),
      stay: Message.Focused(),
      focus: FocusField()
    },
    accounts: props.budget.accounts
      .filter((account) => !account.closed)
      .map((account) => ({ value: account.id, label: account.name })),
    accountId: model.accountId,
    date: model.date,
    memo: model.memo,
    cleared: model.cleared,
    error: model.error,
    saving: model.saving,
    messages: {
      back: Message.Back(),
      amount: (text) => Message.TypedAmount({ text }),
      direction: (direction) => Message.ChoseDirection({ direction }),
      account: (accountId) => Message.ChoseAccount({ accountId }),
      date: (text) => Message.TypedDate({ text }),
      memo: (text) => Message.TypedMemo({ text }),
      toggleCleared: Message.ToggledCleared(),
      save: Message.Saved(),
      focus: FocusField()
    }
  })

const page = (props: EntryPageProps, h: HtmlBuilder<Message>): Html => {
  const model = props.ui

  if (model._tag === "Entering") return form(props, h, model)
  const editing = model.iconFor === null ? undefined : props.budget.payees.find((payee) => payee.id === model.iconFor)

  return editing === undefined ? grid(props, h, model) : iconEditor(props, h, model, editing)
}

export const view = defineView<EntryPageProps, Message>(page)
