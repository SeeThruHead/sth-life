import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import type { Day } from "@sth-life/kernel/Day.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { Milliunits } from "../../../kernel/Money.ts"
import { SignedMoneyInput } from "../../../kernel/MoneyInput.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import { Assignment, Cleared, Flag, Memo } from "../../../domains/transactions/Transaction.ts"
import { RepeatChoice } from "../../../features/transactions/View.ts"
import type { Transaction } from "../../../domains/transactions/Transaction.ts"
import { toggledCleared } from "../../../domains/transactions/Register.ts"
import { AccountId, CategoryId, ScheduledTransactionId, TransactionId } from "../../../kernel/Ids.ts"
import { Draft, EditorMessage, draftOf, edited, newDraft, submitted } from "./editor.ts"
import type { Saving } from "./editor.ts"

export const Submenu = Schema.Literals(["flag", "category", "memo", "account"])

export type Submenu = typeof Submenu.Type

export const Menu = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  submenu: Schema.Option(Submenu),
  memo: Schema.String
})

export type Menu = typeof Menu.Type

export const Reconciling = Schema.Union([
  Schema.TaggedStruct("Asking", {}),
  Schema.TaggedStruct("Entering", { balance: Form.Text })
])

export type Reconciling = typeof Reconciling.Type

export const Model = Schema.Struct({
  selected: Schema.Array(TransactionId),
  anchor: Schema.Option(TransactionId),
  shift: Schema.Boolean,
  toggle: Schema.Boolean,
  editing: Schema.Option(Draft),
  menu: Schema.Option(Menu),
  search: Schema.String,
  reconciling: Schema.Option(Reconciling),
  closeRefused: Schema.NullOr(Milliunits),
  closedSplits: Schema.Array(TransactionId),
  saving: Schema.Boolean
})

export type Model = typeof Model.Type

export const initial: Model = {
  selected: [],
  anchor: Option.none(),
  shift: false,
  toggle: false,
  editing: Option.none(),
  menu: Option.none(),
  search: "",
  reconciling: Option.none(),
  closeRefused: null,
  closedSplits: [],
  saving: false
}

const balanceForm = Form.make({ balance: SignedMoneyInput })

export const MenuAction = Schema.Union([
  Schema.TaggedStruct("Cleared", {}),
  Schema.TaggedStruct("Uncleared", {}),
  Schema.TaggedStruct("Duplicate", {}),
  Schema.TaggedStruct("Flag", { flag: Flag }),
  Schema.TaggedStruct("Categorize", { assignment: Assignment }),
  Schema.TaggedStruct("Memo", {}),
  Schema.TaggedStruct("Move", { accountId: AccountId }),
  Schema.TaggedStruct("Delete", {})
])

export type MenuAction = typeof MenuAction.Type

export const Message = defineMessageUnion({
  ClickedRow: { transactionId: TransactionId },
  CheckedRow: { transactionId: TransactionId },
  CheckedAll: {},
  HeldKey: { key: Schema.Literals(["shift", "toggle"]), held: Schema.Boolean },
  OpenedMenu: { transactionId: TransactionId, x: Schema.Finite, y: Schema.Finite },
  ChoseSubmenu: { submenu: Submenu },
  TypedMenuMemo: { text: Schema.String },
  PressedMenu: { action: MenuAction },
  ClosedMenu: {},
  StartedAdding: {},
  GotEditor: { message: EditorMessage },
  ChoseFirstMatch: { orClose: Schema.Boolean },
  SavedEdit: { andAnother: Schema.Boolean },
  SaveLanded: {},
  SaveFailed: {},
  CancelledEdit: {},
  DeletedEdit: {},
  ToggledCleared: { transactionId: TransactionId },
  Searched: { text: Schema.String },
  PressedEscape: {},
  PressedReconcile: {},
  PressedCloseAccount: {},
  ToggledSplit: { transactionId: TransactionId },
  PressedReopenAccount: {},
  PressedUndo: {},
  PressedRedo: {},
  Stayed: {},
  Focused: {},
  Placed: {},
  PressedEnter: { scheduleId: ScheduledTransactionId },
  AnsweredReconcile: { matches: Schema.Boolean },
  TypedBalance: { text: Schema.String },
  LeftBalance: {},
  FinishedReconcile: {},
  ClosedReconcile: {}
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Save: {
    transactionId: Schema.Option(TransactionId),
    date: Schema.String,
    payee: Schema.String,
    assignment: Assignment,
    memo: Schema.String,
    amount: Schema.Finite,
    flag: Flag,
    repeat: RepeatChoice,
    transferCategory: Schema.NullOr(CategoryId)
  },
  EnterScheduled: { scheduleId: ScheduledTransactionId },
  SetCleared: { transactionIds: Schema.Array(TransactionId), cleared: Cleared },
  Duplicate: { transactionIds: Schema.Array(TransactionId) },
  Flag: { transactionIds: Schema.Array(TransactionId), flag: Flag },
  Categorize: { transactionIds: Schema.Array(TransactionId), assignment: Assignment },
  EditMemo: { transactionIds: Schema.Array(TransactionId), memo: Memo },
  Move: { transactionIds: Schema.Array(TransactionId), accountId: AccountId },
  Delete: { transactionIds: Schema.Array(TransactionId) },
  Reconcile: { balance: Milliunits, adjust: Schema.Boolean },
  CloseAccount: { accountId: AccountId },
  ReopenAccount: { accountId: AccountId },
  Undo: {},
  Redo: {}
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Data = {
  readonly rows: ReadonlyArray<Transaction>
  readonly accounts: ReadonlyArray<Account>
  readonly today: Day
  readonly cleared: Milliunits
  readonly working: Milliunits
  readonly accountId: Option.Option<AccountId>
  readonly firstMatch: (draft: Draft) => Option.Option<string>
}

const choiceOf = (draft: Draft, key: string): EditorMessage =>
  draft.picking === null || draft.picking.line === null
    ? EditorMessage.ChoseCategory({ key })
    : EditorMessage.ChoseLineCategory({ index: draft.picking.line, key })

const firstChosen = (draft: Draft, data: Data, orClose: boolean): Draft => {
  if ((draft.picking?.query ?? "") === "") return orClose ? edited(draft, EditorMessage.ClosedPicker()) : draft

  return Option.match(data.firstMatch(draft), {
    onNone: () => (orClose ? edited(draft, EditorMessage.ClosedPicker()) : draft),
    onSome: (key) => edited(draft, choiceOf(draft, key))
  })
}

const closing = (model: Model, data: Data): Return => {
  if (Option.isNone(data.accountId)) return { model }

  if (data.working !== 0) return { model: { ...model, closeRefused: data.working } }

  return {
    model: { ...model, closeRefused: null },
    outMessage: OutMessage.CloseAccount({ accountId: data.accountId.value })
  }
}

const toggled = <A>(list: ReadonlyArray<A>, item: A): ReadonlyArray<A> =>
  list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]

const ranged = (model: Model, data: Data, anchor: TransactionId, target: TransactionId): Model => {
  const ids = data.rows.map((row) => row.id)
  const from = ids.indexOf(anchor)
  const to = ids.indexOf(target)
  const span = ids.slice(Math.min(from, to), Math.max(from, to) + 1)

  return { ...model, selected: [...model.selected, ...span.filter((id) => !model.selected.includes(id))] }
}

const editRow = (model: Model, data: Data, id: TransactionId): Model => {
  const row = data.rows.find((entry) => entry.id === id)

  return row === undefined ? model : { ...model, editing: Option.some(draftOf(row, data.accounts)) }
}

const clicked = (model: Model, data: Data, id: TransactionId): Model => {
  if (model.shift && Option.isSome(model.anchor)) return ranged(model, data, model.anchor.value, id)

  if (model.toggle) return { ...model, selected: toggled(model.selected, id), anchor: Option.some(id) }

  if (model.selected.length === 1 && model.selected[0] === id) return editRow(model, data, id)

  return { ...model, selected: [id], anchor: Option.some(id) }
}

const opened = (model: Model, id: TransactionId, x: number, y: number): Model => {
  const keep = model.selected.includes(id)

  return {
    ...model,
    selected: keep ? model.selected : [id],
    anchor: keep ? model.anchor : Option.some(id),
    menu: Option.some({ x, y, submenu: Option.none(), memo: "" })
  }
}

const closedMenu = (model: Model): Model => ({ ...model, menu: Option.none() })

const acting = (model: Model, action: MenuAction): Return => {
  const ids = model.selected
  const done = closedMenu(model)

  switch (action._tag) {
    case "Cleared":
      return { model: done, outMessage: OutMessage.SetCleared({ transactionIds: ids, cleared: "cleared" }) }
    case "Uncleared":
      return { model: done, outMessage: OutMessage.SetCleared({ transactionIds: ids, cleared: "uncleared" }) }
    case "Duplicate":
      return { model: done, outMessage: OutMessage.Duplicate({ transactionIds: ids }) }
    case "Flag":
      return { model: done, outMessage: OutMessage.Flag({ transactionIds: ids, flag: action.flag }) }
    case "Categorize":
      return { model: done, outMessage: OutMessage.Categorize({ transactionIds: ids, assignment: action.assignment }) }
    case "Memo":
      return memoAction(model, done)
    case "Move":
      return { model: done, outMessage: OutMessage.Move({ transactionIds: ids, accountId: action.accountId }) }
    case "Delete":
      return {
        model: { ...done, selected: [], anchor: Option.none() },
        outMessage: OutMessage.Delete({ transactionIds: ids })
      }
  }
}

const memoAction = (model: Model, done: Model): Return => {
  const memo = Option.getOrElse(
    Option.map(model.menu, (menu) => menu.memo.trim()),
    () => ""
  )

  if (memo === "") return { model }

  return {
    model: done,
    outMessage: OutMessage.EditMemo({ transactionIds: model.selected, memo: Memo.make(memo.slice(0, 500)) })
  }
}

const saveOut = (draft: Draft, saving: Saving): OutMessage =>
  OutMessage.Save({ transactionId: draft.transactionId, ...saving })

const savedEdit = (model: Model, data: Data, andAnother: boolean): Return =>
  Option.match(model.editing, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = submitted(draft, data.accounts, data.today)

      return Option.match(checked.saving, {
        onNone: () => ({ model: { ...model, editing: Option.some(checked.draft) } }),
        onSome: (saving) => ({
          model: andAnother
            ? { ...model, editing: Option.some(newDraft(data.today)) }
            : { ...model, editing: Option.some(checked.draft), saving: true },
          outMessage: saveOut(draft, saving)
        })
      })
    }
  })

const withMenu = (model: Model, change: (menu: Menu) => Menu): Model => ({
  ...model,
  menu: Option.map(model.menu, change)
})

const allIds = (data: Data): ReadonlyArray<TransactionId> => data.rows.map((row) => row.id)

const clearing = (model: Model, data: Data, id: TransactionId): Return => {
  const row = data.rows.find((entry) => entry.id === id)

  if (row === undefined) return { model }

  if (row.cleared === "reconciled") return { model }

  return { model, outMessage: OutMessage.SetCleared({ transactionIds: [id], cleared: toggledCleared(row.cleared) }) }
}

const deletedEdit = (model: Model): Return => {
  const closed = { ...model, editing: Option.none(), selected: [] }

  return Option.match(
    Option.flatMap(model.editing, (draft) => draft.transactionId),
    {
      onNone: () => ({ model: closed }),
      onSome: (transactionId) => ({ model: closed, outMessage: OutMessage.Delete({ transactionIds: [transactionId] }) })
    }
  )
}

type Entering = Extract<Reconciling, { readonly _tag: "Entering" }>

const entering = (model: Model, change: (draft: Entering) => Entering): Model =>
  Option.match(model.reconciling, {
    onNone: () => model,
    onSome: (step) => (step._tag === "Entering" ? { ...model, reconciling: Option.some(change(step)) } : model)
  })

const finished = (model: Model): Return =>
  Option.match(
    Option.filter(model.reconciling, (step): step is Entering => step._tag === "Entering"),
    {
      onNone: () => ({ model }),
      onSome: (step) => {
        const checked = balanceForm.submit(step)

        return Option.match(checked.values, {
          onNone: () => ({ model: { ...model, reconciling: Option.some(checked.draft) } }),
          onSome: ({ balance }) => ({
            model: { ...model, reconciling: Option.none() },
            outMessage: OutMessage.Reconcile({ balance, adjust: true })
          })
        })
      }
    }
  )

export const update = (model: Model, message: Message, data: Data): Return =>
  Message.match<Return>(message, {
    ClickedRow: ({ transactionId }) => ({ model: clicked(model, data, transactionId) }),
    CheckedRow: ({ transactionId }) => ({
      model: { ...model, selected: toggled(model.selected, transactionId), anchor: Option.some(transactionId) }
    }),
    CheckedAll: () => ({
      model: { ...model, selected: model.selected.length === data.rows.length ? [] : allIds(data) }
    }),
    HeldKey: ({ key, held }) => ({ model: key === "shift" ? { ...model, shift: held } : { ...model, toggle: held } }),
    OpenedMenu: ({ transactionId, x, y }) => ({ model: opened(model, transactionId, x, y) }),
    ChoseSubmenu: ({ submenu }) => ({ model: withMenu(model, (menu) => ({ ...menu, submenu: Option.some(submenu) })) }),
    TypedMenuMemo: ({ text }) => ({ model: withMenu(model, (menu) => ({ ...menu, memo: text })) }),
    PressedMenu: ({ action }) => acting(model, action),
    ClosedMenu: () => ({ model: closedMenu(model) }),
    StartedAdding: () => ({ model: { ...model, editing: Option.some(newDraft(data.today)) } }),
    GotEditor: ({ message: child }) => ({
      model: { ...model, editing: Option.map(model.editing, (draft) => edited(draft, child)) }
    }),
    ChoseFirstMatch: ({ orClose }) => ({
      model: { ...model, editing: Option.map(model.editing, (draft) => firstChosen(draft, data, orClose)) }
    }),
    SavedEdit: ({ andAnother }) => savedEdit(model, data, andAnother),
    PressedEnter: ({ scheduleId }) => ({ model, outMessage: OutMessage.EnterScheduled({ scheduleId }) }),
    SaveLanded: () => ({ model: model.saving ? { ...model, editing: Option.none(), saving: false } : model }),
    SaveFailed: () => ({ model: { ...model, saving: false } }),
    CancelledEdit: () => ({ model: { ...model, editing: Option.none() } }),
    DeletedEdit: () => deletedEdit(model),
    ToggledCleared: ({ transactionId }) => clearing(model, data, transactionId),
    Searched: ({ text }) => ({ model: { ...model, search: text } }),
    PressedEscape: () => ({
      model: { ...model, selected: [], anchor: Option.none(), editing: Option.none(), menu: Option.none() }
    }),
    PressedCloseAccount: () => closing(model, data),
    ToggledSplit: ({ transactionId }) => ({
      model: { ...model, closedSplits: toggled(model.closedSplits, transactionId) }
    }),
    PressedReopenAccount: () =>
      Option.match(data.accountId, {
        onNone: () => ({ model }),
        onSome: (accountId) => ({
          model: { ...model, closeRefused: null },
          outMessage: OutMessage.ReopenAccount({ accountId })
        })
      }),
    PressedReconcile: () => ({
      model: {
        ...model,
        reconciling: Option.isSome(model.reconciling) ? Option.none() : Option.some({ _tag: "Asking" })
      }
    }),
    AnsweredReconcile: ({ matches }) =>
      matches
        ? {
            model: { ...model, reconciling: Option.none() },
            outMessage: OutMessage.Reconcile({ balance: data.cleared, adjust: false })
          }
        : { model: { ...model, reconciling: Option.some({ _tag: "Entering", balance: Form.blank }) } },
    TypedBalance: ({ text }) => ({ model: entering(model, (draft) => balanceForm.edit(draft, "balance", text)) }),
    LeftBalance: () => ({ model: entering(model, (draft) => balanceForm.leave(draft, "balance")) }),
    FinishedReconcile: () => finished(model),
    ClosedReconcile: () => ({ model: { ...model, reconciling: Option.none() } }),
    PressedUndo: () => ({ model, outMessage: OutMessage.Undo() }),
    PressedRedo: () => ({ model, outMessage: OutMessage.Redo() }),
    Stayed: () => ({ model }),
    Focused: () => ({ model }),
    Placed: () => ({ model })
  })
