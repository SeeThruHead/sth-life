import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Memo, Payee } from "../../../domains/transactions/Transaction.ts"
import type { Transaction } from "../../../domains/transactions/Transaction.ts"
import { dollars } from "../../../kernel/Money.ts"
import { TransactionId } from "../../../kernel/Ids.ts"
import * as SampleAccounts from "../../sample/accounts.ts"
import * as SampleBudget from "../../sample/budget.ts"
import { EditorMessage, categoryKey, draftOf, edited, flagFrom, newDraft, submitted } from "./editor.ts"
import type { Draft } from "./editor.ts"
import {
  accountName,
  categoryOptions,
  reconcileView,
  editorView,
  firstMatch,
  moveTargets,
  pageFrom,
  rowsOf,
  shownFrom
} from "./props.ts"
import { Message, OutMessage, initial, update } from "./update.ts"
import type { Model, Return } from "./update.ts"

const today = Day.make("2026-02-15")
const checking = SampleAccounts.accountId(1)

const page = {
  accountId: Option.some(checking),
  accounts: SampleAccounts.accounts,
  groups: SampleBudget.groups,
  transactions: SampleAccounts.transactions,
  scheduled: SampleAccounts.scheduled,
  month: SampleBudget.february,
  today
}

const rows = rowsOf(page, initial)

const data = {
  rows,
  accounts: SampleAccounts.accounts,
  today,
  cleared: dollars(3959.51),
  working: dollars(3959.51),
  accountId: Option.some(checking),
  firstMatch: (draft: Draft) => firstMatch(page, draft)
}

const run = (messages: ReadonlyArray<Message>, model: Model = initial): Return =>
  messages.reduce<Return>((state, message) => update(state.model, message, data), { model })

const byPayee = (payee: string): Transaction => {
  const found = rows.find((row) => row.payee === payee)

  if (found === undefined) throw new Error(`no ${payee}`)

  return found
}

const netflix = byPayee("Netflix")
const shell = byPayee("Shell Gas")
const hydro = byPayee("Hydro One")

describe("account page", () => {
  it("a click selects one row, a second click edits it, shift adds a range and cmd toggles", () => {
    const one = run([Message.ClickedRow({ transactionId: netflix.id })]).model
    expect(one.selected).toEqual([netflix.id])
    expect(Option.isSome(run([Message.ClickedRow({ transactionId: netflix.id })], one).model.editing)).toBe(true)

    const range = run(
      [Message.HeldKey({ key: "shift", held: true }), Message.ClickedRow({ transactionId: shell.id })],
      one
    ).model

    expect(range.selected).toHaveLength(2)

    const toggled = run(
      [
        Message.HeldKey({ key: "shift", held: false }),
        Message.HeldKey({ key: "toggle", held: true }),
        Message.ClickedRow({ transactionId: netflix.id })
      ],
      range
    ).model

    expect(toggled.selected).toEqual([shell.id])

    const plain = run(
      [Message.HeldKey({ key: "toggle", held: false }), Message.ClickedRow({ transactionId: hydro.id })],
      toggled
    )

    expect(plain.model.selected).toEqual([hydro.id])
    expect(run([Message.CheckedRow({ transactionId: hydro.id })], plain.model).model.selected).toEqual([])
    expect(run([Message.CheckedAll()]).model.selected).toHaveLength(rows.length)
    expect(run([Message.CheckedAll(), Message.CheckedAll()]).model.selected).toEqual([])
    expect(run([Message.ClickedRow({ transactionId: hydro.id }), Message.PressedEscape()]).model).toEqual({
      ...initial,
      anchor: Option.none()
    })
    const missing = TransactionId.make("01900000-0000-7000-8000-000000000999")
    const gone = { ...initial, selected: [missing] }
    expect(run([Message.ClickedRow({ transactionId: missing })], gone).model.editing).toEqual(Option.none())
  })

  it("the right-click menu keeps a selection that includes the row, and each action applies to the selection", () => {
    const selected = run([
      Message.CheckedRow({ transactionId: netflix.id }),
      Message.CheckedRow({ transactionId: shell.id })
    ]).model

    const open = run([Message.OpenedMenu({ transactionId: shell.id, x: 10, y: 20 })], selected).model
    expect(open.selected).toEqual([netflix.id, shell.id])
    const elsewhere = run([Message.OpenedMenu({ transactionId: hydro.id, x: 1, y: 2 })], selected).model
    expect(elsewhere.selected).toEqual([hydro.id])
    const ids = [netflix.id, shell.id]

    const press = (action: Parameters<typeof Message.PressedMenu>[0]["action"]) =>
      run([Message.PressedMenu({ action })], open)

    expect(press({ _tag: "Cleared" }).outMessage).toEqual(
      OutMessage.SetCleared({ transactionIds: ids, cleared: "cleared" })
    )
    expect(press({ _tag: "Uncleared" }).outMessage).toEqual(
      OutMessage.SetCleared({ transactionIds: ids, cleared: "uncleared" })
    )
    expect(press({ _tag: "Duplicate" }).outMessage).toEqual(OutMessage.Duplicate({ transactionIds: ids }))
    expect(press({ _tag: "Flag", flag: "blue" }).outMessage).toEqual(
      OutMessage.Flag({ transactionIds: ids, flag: "blue" })
    )
    expect(press({ _tag: "Categorize", assignment: { _tag: "ReadyToAssign" } }).outMessage).toEqual(
      OutMessage.Categorize({ transactionIds: ids, assignment: { _tag: "ReadyToAssign" } })
    )
    expect(press({ _tag: "Move", accountId: SampleAccounts.accountId(2) }).outMessage).toEqual(
      OutMessage.Move({ transactionIds: ids, accountId: SampleAccounts.accountId(2) })
    )
    const deleted = press({ _tag: "Delete" })
    expect(deleted.outMessage).toEqual(OutMessage.Delete({ transactionIds: ids }))
    expect(deleted.model.selected).toEqual([])
    expect(press({ _tag: "Memo" }).outMessage).toBeUndefined()

    const memo = run(
      [
        Message.ChoseSubmenu({ submenu: "memo" }),
        Message.TypedMenuMemo({ text: " Hi " }),
        Message.PressedMenu({ action: { _tag: "Memo" } })
      ],
      open
    )

    expect(memo.outMessage).toEqual(OutMessage.EditMemo({ transactionIds: ids, memo: Memo.make("Hi") }))
    expect(memo.model.menu).toEqual(Option.none())
    expect(run([Message.ClosedMenu()], open).model.menu).toEqual(Option.none())
    expect(
      run([Message.TypedMenuMemo({ text: "x" }), Message.PressedMenu({ action: { _tag: "Memo" } })]).outMessage
    ).toBeUndefined()
  })

  it("adding and editing a transaction checks the date, and saving another starts a fresh row", () => {
    const adding = run([Message.StartedAdding()]).model

    const bad = run(
      [Message.GotEditor({ message: EditorMessage.TypedDate({ text: "" }) }), Message.SavedEdit({ andAnother: false })],
      adding
    )

    expect(bad.outMessage).toBeUndefined()
    expect(Option.map(bad.model.editing, (draft) => draft.date._tag)).toEqual(Option.some("Invalid"))

    const good = run(
      [
        Message.GotEditor({ message: EditorMessage.TypedDate({ text: "2026-02-16" }) }),
        Message.GotEditor({ message: EditorMessage.TypedPayee({ text: " Indigo " }) }),
        Message.GotEditor({ message: EditorMessage.ChoseCategory({ key: `category:${SampleBudget.categoryId(7)}` }) }),
        Message.GotEditor({ message: EditorMessage.TypedMemo({ text: " Book " }) }),
        Message.GotEditor({ message: EditorMessage.TypedOutflow({ text: "$24.99" }) }),
        Message.SavedEdit({ andAnother: true })
      ],
      bad.model
    )

    expect(good.outMessage).toEqual(
      OutMessage.Save({
        transactionId: Option.none(),
        date: "2026-02-16",
        payee: "Indigo",
        assignment: { _tag: "Category", categoryId: SampleBudget.categoryId(7) },
        memo: "Book",
        amount: dollars(-24.99),
        flag: "none",
        repeat: "never",
        transferCategory: SampleBudget.categoryId(7)
      })
    )
    expect(good.model.editing).toEqual(Option.some(newDraft(today)))
    const once = run([Message.StartedAdding(), Message.SavedEdit({ andAnother: false })])
    expect(once.outMessage?._tag).toBe("Save")
    expect(Option.isSome(once.model.editing)).toBe(true)
    expect(once.model.saving).toBe(true)
    const landed = run([Message.SaveLanded()], once.model).model
    expect(landed.editing).toEqual(Option.none())
    expect(landed.saving).toBe(false)
    const refused = run([Message.SaveFailed()], once.model).model
    expect(Option.isSome(refused.editing)).toBe(true)
    expect(refused.saving).toBe(false)
    expect(run([Message.SaveLanded()], good.model).model).toEqual(good.model)
    expect(run([Message.CancelledEdit()], good.model).model.editing).toEqual(Option.none())
    expect(run([Message.SavedEdit({ andAnother: false })]).outMessage).toBeUndefined()
    expect(run([Message.GotEditor({ message: EditorMessage.TypedMemo({ text: "x" }) })]).model).toEqual(initial)
  })

  it("the cleared icon toggles one transaction, and the toolbar asks for search, reconcile, undo and redo", () => {
    expect(run([Message.ToggledCleared({ transactionId: shell.id })]).outMessage).toEqual(
      OutMessage.SetCleared({ transactionIds: [shell.id], cleared: "cleared" })
    )
    expect(
      run([Message.ToggledCleared({ transactionId: TransactionId.make("01900000-0000-7000-8000-000000000999") })])
        .outMessage
    ).toBeUndefined()
    expect(run([Message.Searched({ text: "gro" })]).model.search).toBe("gro")
    expect(run([Message.PressedReconcile()]).model.reconciling).toEqual(Option.some({ _tag: "Asking" }))
    expect(run([Message.PressedUndo()]).outMessage).toEqual(OutMessage.Undo())
    expect(run([Message.PressedRedo()]).outMessage).toEqual(OutMessage.Redo())
    expect(run([Message.Stayed(), Message.Focused(), Message.Placed()]).model).toEqual(initial)
  })
})

describe("account props", () => {
  it("the header sums the account, and all accounts sum every account", () => {
    expect(shownFrom(page, initial)).toMatchObject({
      name: "Main Checking",
      cleared: "$3,959.51",
      uncleared: "-$83.99",
      working: "$3,875.52",
      checked: "none",
      warnings: true
    })
    const everything = { ...page, accountId: Option.none() }
    expect(accountName(everything)).toBe("All Accounts")
    expect(shownFrom(everything, initial).working).toBe("$12,675.52")
    expect(rowsOf(everything, initial)).toHaveLength(SampleAccounts.transactions.length)
    expect(accountName({ ...page, accountId: Option.some(SampleAccounts.accountId(9)) })).toBe("Account")
    expect(moveTargets(page).map((target) => target.name)).toEqual(["Savings", "Visa", "RRSP"])
    expect(moveTargets(everything)).toHaveLength(4)
  })

  it("rows read as the register shows them, and the search looks at payee, memo and category", () => {
    const lines = shownFrom(page, initial).lines
    const first = lines[0]
    expect(first).toMatchObject({
      _tag: "Row",
      row: {
        payee: "ACME Corp",
        category: { _tag: "Name", text: "Inflow: Ready to Assign" },
        inflow: "$3,500.00",
        outflow: ""
      }
    })
    expect(rowsOf(page, { ...initial, search: "GROCERIES" }).map((row) => row.payee)).toEqual(["Loblaws", "Costco"])
    expect(rowsOf(page, { ...initial, search: "rent" }).map((row) => row.payee)).toEqual(["Landlord Properties"])

    const unknown = {
      ...page,
      transactions: [
        {
          ...netflix,
          payee: Payee.make(""),
          assignment: { _tag: "Category" as const, categoryId: SampleBudget.categoryId(99) }
        }
      ]
    }

    expect(shownFrom(unknown, initial).lines[0]).toMatchObject({
      row: { payee: "—", category: { _tag: "Name", text: "Unknown Category" } }
    })
    const some = shownFrom(page, { ...initial, selected: [netflix.id] })
    expect(some.checked).toBe("some")
    expect(shownFrom(page, { ...initial, selected: rows.map((row) => row.id) }).checked).toBe("all")
  })

  it("an edited row shows the editor in place, and a new one shows above the list", () => {
    const editing = { ...initial, editing: Option.some(draftOf(netflix, SampleAccounts.accounts)) }
    expect(shownFrom(page, editing).lines.find((line) => line._tag === "Editing")).toMatchObject({
      editor: {
        payee: "Netflix",
        outflow: "15.99",
        inflow: "",
        outflowPlaceholder: "$15.99",
        inflowPlaceholder: "Inflow",
        adding: false
      }
    })
    const adding = shownFrom(page, { ...initial, editing: Option.some(newDraft(today)) })
    expect(Option.map(adding.adding, (editor) => [editor.adding, editor.outflowPlaceholder])).toEqual(
      Option.some([true, "Outflow"])
    )
    expect(Option.getOrThrow(adding.adding).payees).toContain("Transfer: Savings")
    expect(Option.getOrThrow(adding.adding).payees).not.toContain("Transfer: Main Checking")
    expect(editorView({ ...page, accountId: Option.none() }, newDraft(today)).payees).toContain(
      "Transfer: Main Checking"
    )
  })
})

describe("transaction editor", () => {
  it("starts from a transaction, showing a transfer as its account and money in its own column", () => {
    const transfer = byPayee("Transfer: Savings")
    expect(draftOf(transfer, SampleAccounts.accounts)).toMatchObject({
      payee: "Transfer: Savings",
      outflow: "500.00",
      inflow: ""
    })
    expect(
      draftOf(
        { ...transfer, assignment: { _tag: "Transfer", accountId: SampleAccounts.accountId(9) } },
        SampleAccounts.accounts
      ).payee
    ).toBe("Transfer: Savings")
    expect(draftOf(byPayee("ACME Corp"), SampleAccounts.accounts)).toMatchObject({
      inflow: "3500.00",
      outflow: "",
      category: "ready"
    })
    expect(categoryKey({ _tag: "None" })).toBe("")
  })

  it("typing in one money column clears the other, a transfer payee becomes a transfer, and amounts can be relative", () => {
    const draft = draftOf(netflix, SampleAccounts.accounts)
    const inflow = edited(draft, EditorMessage.TypedInflow({ text: "5" }))
    expect([inflow.inflow, inflow.outflow]).toEqual(["5", ""])

    const transfer = submitted(
      edited(draft, EditorMessage.TypedPayee({ text: "Transfer: Visa" })),
      SampleAccounts.accounts,
      today
    )

    expect(Option.map(transfer.saving, (saving) => saving.assignment)).toEqual(
      Option.some({ _tag: "Transfer", accountId: SampleAccounts.accountId(3) })
    )

    const relative = submitted(
      edited(draft, EditorMessage.TypedOutflow({ text: "+2" })),
      SampleAccounts.accounts,
      today
    )

    expect(Option.map(relative.saving, (saving) => saving.amount)).toEqual(Option.some(dollars(-17.99)))
    const nonsense = submitted({ ...draft, outflow: "/0" }, SampleAccounts.accounts, today)
    expect(Option.map(nonsense.saving, (saving) => saving.amount)).toEqual(Option.some(dollars(-15.99)))
    const plain = submitted({ ...draft, category: "" }, SampleAccounts.accounts, today)
    expect(Option.map(plain.saving, (saving) => saving.assignment)).toEqual(Option.some({ _tag: "None" }))
    const ready = submitted({ ...draft, category: "ready" }, SampleAccounts.accounts, today)
    expect(Option.map(ready.saving, (saving) => saving.assignment)).toEqual(Option.some({ _tag: "ReadyToAssign" }))
    expect(submitted({ ...draft, date: Form.filled("") }, SampleAccounts.accounts, today).saving).toEqual(Option.none())
    const repeating = edited(newDraft(today), EditorMessage.ChoseRepeat({ repeat: "monthly" }))
    expect(submitted(repeating, SampleAccounts.accounts, today).draft.date).toEqual({
      _tag: "Invalid",
      value: today,
      errors: ["A schedule starts after today"]
    })
    expect(
      Option.isSome(submitted({ ...repeating, date: Form.filled("2026-02-16") }, SampleAccounts.accounts, today).saving)
    ).toBe(true)
  })
})

describe("choosing a category in the editor", () => {
  it("opens the picker for a field, searches, closes, and a transfer choice sets the payee", () => {
    const draft = newDraft(today)
    expect(edited(draft, EditorMessage.SearchedCategories({ text: "gro" }))).toEqual(draft)
    const opened = edited(draft, EditorMessage.OpenedPicker({ line: null }))
    expect(opened.picking).toEqual({ line: null, query: "" })
    const searching = edited(opened, EditorMessage.SearchedCategories({ text: "gro" }))
    expect(searching.picking).toEqual({ line: null, query: "gro" })
    expect(edited(searching, EditorMessage.ClosedPicker()).picking).toBeNull()
    const transfer = edited(searching, EditorMessage.ChoseCategory({ key: "transfer:Visa" }))
    expect(transfer).toMatchObject({ payee: "Transfer: Visa", category: "", picking: null })
  })

  it("Tab or Enter takes the top match of what was typed by the time the key arrives, for the transaction or a split line", () => {
    const adding = run([Message.StartedAdding()]).model

    const typed = run(
      [
        Message.GotEditor({ message: EditorMessage.OpenedPicker({ line: null }) }),
        Message.GotEditor({ message: EditorMessage.SearchedCategories({ text: "coff" }) }),
        Message.ChoseFirstMatch({ orClose: true })
      ],
      adding
    ).model

    const nothing = run(
      [
        Message.GotEditor({ message: EditorMessage.OpenedPicker({ line: null }) }),
        Message.GotEditor({ message: EditorMessage.SearchedCategories({ text: "zzz" }) })
      ],
      adding
    ).model

    const line = run(
      [
        Message.GotEditor({ message: EditorMessage.OpenedSplit() }),
        Message.GotEditor({ message: EditorMessage.AddedLine() }),
        Message.GotEditor({ message: EditorMessage.OpenedPicker({ line: 0 }) }),
        Message.GotEditor({ message: EditorMessage.SearchedCategories({ text: "coff" }) }),
        Message.ChoseFirstMatch({ orClose: false })
      ],
      adding
    ).model

    const coffee = editorView(page, { ...newDraft(today), picking: { line: null, query: "coff" } }).pickerGroups[0]
      ?.items[0]?.value

    expect(Option.map(typed.editing, (draft) => [draft.category, draft.picking])).toEqual(Option.some([coffee, null]))
    expect(
      Option.map(run([Message.ChoseFirstMatch({ orClose: false })], nothing).model.editing, (draft) => draft.picking)
    ).toEqual(Option.some({ line: null, query: "zzz" }))
    expect(
      Option.map(run([Message.ChoseFirstMatch({ orClose: true })], nothing).model.editing, (draft) => draft.picking)
    ).toEqual(Option.some(null))
    expect(Option.map(line.editing, (draft) => draft.lines[0]?.category)).toEqual(Option.some(coffee))
    expect(run([Message.ChoseFirstMatch({ orClose: true })]).model).toEqual(initial)
    const untyped = run([Message.GotEditor({ message: EditorMessage.OpenedPicker({ line: null }) })], adding).model
    expect(
      Option.map(run([Message.ChoseFirstMatch({ orClose: true })], untyped).model.editing, (draft) => [
        draft.category,
        draft.picking
      ])
    ).toEqual(Option.some(["", null]))
    expect(run([Message.ChoseFirstMatch({ orClose: false })], untyped).model).toEqual(untyped)
    expect(run([Message.ChoseFirstMatch({ orClose: true })], adding).model).toEqual(adding)
  })

  it("lists every category with what it has this month, narrowed by the search, with Split and transfers", () => {
    const view = editorView(page, { ...newDraft(today), picking: { line: null, query: "COFF" } })
    expect(view.pickerGroups).toEqual([
      { group: "🍽️ Flexible Spending", items: [expect.objectContaining({ label: "☕ Coffee", overspent: false })] }
    ])
    const others = editorView(page, { ...newDraft(today), picking: { line: null, query: "" } }).pickerGroups.at(-1)
    expect(others?.items.map((item) => item.label)).toEqual([
      "Split",
      "Transfer: Savings",
      "Transfer: Visa",
      "Transfer: RRSP"
    ])
    const chosen = editorView(page, { ...newDraft(today), category: "ready", picking: { line: null, query: "" } })
    expect(chosen.pickerGroups[0]).toEqual({
      group: "Selected",
      items: [expect.objectContaining({ label: "Inflow: Ready to Assign" })]
    })
    expect(chosen.linePickerGroups.map((group) => group.group)).not.toContain("Split & transfers")
    const grouped = editorView(page, { ...newDraft(today), picking: { line: 0, query: "fixed" } })
    expect(grouped.pickerGroups.map((group) => group.items.length)).toEqual([4])
    expect(editorView(page, { ...newDraft(today), category: "split" }).categoryShown).toBe("Split")
    expect(editorView(page, { ...newDraft(today), category: "gone" }).categoryShown).toBe("")
    expect(categoryOptions(SampleBudget.groups)[1]?.items[0]).toEqual({
      value: `category:${SampleBudget.categoryId(1)}`,
      label: "🏠 Rent"
    })
  })
})

describe("the register's page from the budget", () => {
  it("shows one account when an account is open, and every account otherwise", () => {
    const source = {
      accounts: SampleAccounts.accounts,
      groups: [],
      transactions: [],
      scheduled: [],
      month: SampleBudget.february,
      today: Day.make("2026-02-15")
    }

    const accountId = SampleAccounts.accountId(1)

    expect(pageFrom(source, { _tag: "Account", accountId }).accountId).toEqual(Option.some(accountId))
    expect(pageFrom(source, { _tag: "Accounts" }).accountId).toEqual(Option.none())
  })
})

describe("deleting from the editor", () => {
  it("deletes the transaction being edited and closes the editor, and does nothing while adding", () => {
    const transactionId = rows[0]?.id ?? TransactionId.make("01900000-0000-7000-8000-0000000000ff")

    const editing = update(
      update(initial, Message.ClickedRow({ transactionId }), data).model,
      Message.ClickedRow({ transactionId }),
      data
    ).model

    const deleted = update(editing, Message.DeletedEdit(), data)
    const adding = update(update(initial, Message.StartedAdding(), data).model, Message.DeletedEdit(), data)

    expect(deleted.outMessage).toEqual(OutMessage.Delete({ transactionIds: [transactionId] }))
    expect(Option.isNone(deleted.model.editing)).toBe(true)
    expect(adding.outMessage).toBeUndefined()
  })
})

describe("flagging in the editor", () => {
  it("keeps the chosen flag, and reads an unknown choice as no flag", () => {
    const draft = newDraft(today)

    expect(edited(draft, EditorMessage.ChoseFlag({ flag: "red" })).flag).toBe("red")
    expect([flagFrom("purple"), flagFrom("tartan")]).toEqual(["purple", "none"])
  })
})

describe("repeating and entering schedules", () => {
  it("a new transaction can be set to repeat, and entering a schedule asks for it to be entered", () => {
    const repeating = run([
      Message.StartedAdding(),
      Message.GotEditor({ message: EditorMessage.ChoseRepeat({ repeat: "monthly" }) }),
      Message.GotEditor({ message: EditorMessage.TypedDate({ text: "2026-02-16" }) }),
      Message.SavedEdit({ andAnother: false })
    ])

    const scheduleId = SampleAccounts.scheduleId(1)

    expect(repeating.outMessage).toMatchObject({ _tag: "Save", repeat: "monthly" })
    expect(run([Message.PressedEnter({ scheduleId })]).outMessage).toEqual(OutMessage.EnterScheduled({ scheduleId }))
    expect(shownFrom(page, initial).scheduled).toEqual([
      {
        id: scheduleId,
        date: "03/01/2026",
        payee: "Landlord",
        category: "🏠 Fixed Bills: 🏠 Rent",
        memo: "March rent",
        outflow: "$1,800.00",
        inflow: "",
        repeat: "Every month"
      }
    ])
    expect(shownFrom({ ...page, accountId: Option.none() }, initial).scheduled).toHaveLength(1)
    expect(shownFrom({ ...page, accountId: Option.some(SampleAccounts.accountId(2)) }, initial).scheduled).toEqual([])

    const income = SampleAccounts.scheduled.map((upcoming) => ({
      ...upcoming,
      payee: Payee.make(""),
      amount: dollars(2500)
    }))

    expect(shownFrom({ ...page, scheduled: income }, initial).scheduled).toMatchObject([
      { payee: "—", outflow: "", inflow: "$2,500.00" }
    ])
  })
})

describe("reconciling the account", () => {
  it("a matching balance reconciles at once; otherwise the bank's balance is typed, checked and sent with an adjustment", () => {
    const asked = run([Message.PressedReconcile()])
    expect(reconcileView(page, asked.model)).toEqual(Option.some({ _tag: "Asking", cleared: "$3,959.51" }))
    expect(run([Message.PressedReconcile()], asked.model).model.reconciling).toEqual(Option.none())
    const yes = run([Message.AnsweredReconcile({ matches: true })], asked.model)
    expect(yes.outMessage).toEqual(OutMessage.Reconcile({ balance: dollars(3959.51), adjust: false }))
    expect(yes.model.reconciling).toEqual(Option.none())

    const entering = run([Message.AnsweredReconcile({ matches: false })], asked.model).model

    const bad = run(
      [Message.TypedBalance({ text: "abc" }), Message.LeftBalance(), Message.FinishedReconcile()],
      entering
    )

    expect(bad.outMessage).toBeUndefined()
    expect(reconcileView(page, bad.model)).toMatchObject(Option.some({ _tag: "Entering", adjustment: null }))
    const typed = run([Message.TypedBalance({ text: "4,000" })], entering).model
    expect(reconcileView(page, typed)).toMatchObject(Option.some({ _tag: "Entering", adjustment: "$40.49" }))
    expect(reconcileView(page, run([Message.TypedBalance({ text: "3959.51" })], entering).model)).toMatchObject(
      Option.some({ adjustment: null })
    )
    const finished = run([Message.FinishedReconcile()], typed)
    expect(finished.outMessage).toEqual(OutMessage.Reconcile({ balance: dollars(4000), adjust: true }))
    expect(run([Message.ClosedReconcile()], typed).model.reconciling).toEqual(Option.none())
    expect(
      run([Message.TypedBalance({ text: "1" }), Message.LeftBalance(), Message.FinishedReconcile()], asked.model).model
    ).toEqual(asked.model)
    expect(run([Message.FinishedReconcile(), Message.TypedBalance({ text: "1" })]).model).toEqual(initial)
  })

  it("a reconciled transaction is locked: pressing its lock changes nothing", () => {
    const locked =
      rows.find((row) => row.cleared === "reconciled")?.id ?? TransactionId.make("01900000-0000-7000-8000-0000000000ff")

    expect(run([Message.ToggledCleared({ transactionId: locked })]).outMessage).toBeUndefined()
  })
})

const editor = (message: Parameters<typeof edited>[1]) => Message.GotEditor({ message })
const draft = (state: Return) => Option.getOrThrow(state.model.editing)

describe("splitting in the editor", () => {
  const groceries = SampleBudget.categoryId(7)
  const fuel = SampleBudget.categoryId(8)

  const splitting = [
    Message.StartedAdding(),
    editor(EditorMessage.TypedDate({ text: "2026-02-15" })),
    editor(EditorMessage.TypedPayee({ text: "Costco" })),
    editor(EditorMessage.TypedOutflow({ text: "150.00" })),
    editor(EditorMessage.ChoseCategory({ key: "split" })),
    editor(EditorMessage.ChoseLineCategory({ index: 0, key: `category:${groceries}` })),
    editor(EditorMessage.TypedLineOutflow({ index: 0, text: "100.00" })),
    editor(EditorMessage.ChoseLineCategory({ index: 1, key: `category:${fuel}` })),
    editor(EditorMessage.TypedLineOutflow({ index: 1, text: "40.00" }))
  ]

  it("choosing Split starts two lines, the first holding the whole amount, and opens the split", () => {
    const chosen = draft(run(splitting.slice(0, 5)))
    expect([chosen.lines, chosen.splitOpen]).toEqual([
      [
        { category: "", memo: "", outflow: "150.00", inflow: "" },
        { category: "", memo: "", outflow: "", inflow: "" }
      ],
      true
    ])

    const again = draft(
      run(
        [editor(EditorMessage.ChoseCategory({ key: "ready" })), editor(EditorMessage.ChoseCategory({ key: "split" }))],
        run(splitting).model
      )
    )

    expect(again.lines.map((line) => line.outflow)).toEqual(["150.00", ""])
  })

  it("lines that don't add up are refused on Done and on Save, then a balanced split is sent with each line", () => {
    const short = run([...splitting, editor(EditorMessage.ClosedSplit())])
    expect([draft(short).splitOpen, draft(short).splitError]).toEqual([
      true,
      "The split lines must add up to the transaction's amount"
    ])
    expect(run([Message.SavedEdit({ andAnother: false })], short.model).outMessage).toBeUndefined()

    const balanced = run(
      [
        editor(EditorMessage.TypedLineOutflow({ index: 1, text: "50.00" })),
        editor(EditorMessage.TypedLineMemo({ index: 1, text: " gas " })),
        editor(EditorMessage.ClosedSplit())
      ],
      short.model
    )

    expect([draft(balanced).splitOpen, draft(balanced).splitError]).toEqual([false, null])
    expect(run([Message.SavedEdit({ andAnother: false })], balanced.model).outMessage).toMatchObject({
      assignment: {
        _tag: "Split",
        lines: [
          { categoryId: groceries, amount: dollars(-100), memo: "" },
          { categoryId: fuel, amount: dollars(-50), memo: "gas" }
        ]
      },
      amount: dollars(-150)
    })
  })

  it("lines can be added, removed, reopened and given inflows, and a line with no category is refused", () => {
    const changed = draft(
      run([
        ...splitting,
        editor(EditorMessage.AddedLine()),
        editor(EditorMessage.TypedLineInflow({ index: 2, text: "5" })),
        editor(EditorMessage.ChoseLineCategory({ index: 2, key: "ready" })),
        editor(EditorMessage.RemovedLine({ index: 1 })),
        editor(EditorMessage.OpenedSplit())
      ])
    )

    expect(changed.lines.map((line) => [line.category, line.outflow, line.inflow])).toEqual([
      [`category:${groceries}`, "100.00", ""],
      ["ready", "", "5"]
    ])
    expect(changed.splitOpen).toBe(true)
    const blank = run([...splitting, editor(EditorMessage.AddedLine()), Message.SavedEdit({ andAnother: false })])
    expect(draft(blank).splitError).toBe("Choose a category for every split line")
  })

  it("the view shows what's left to split, the lines' shares, and a saved split opens with its lines", () => {
    const open = draft(run(splitting))
    const view = editorView(page, open)
    expect([view.splitting, view.splitOpen, view.inflowSplit, view.left, view.total]).toEqual([
      true,
      true,
      false,
      "-$10.00",
      "-$150.00"
    ])
    expect(view.shares.map((share) => [share.category, share.outflow])).toEqual([
      [
        SampleBudget.groups.flatMap((group) => group.categories).find((category) => category.id === groceries)?.name,
        "$100.00"
      ],
      [
        SampleBudget.groups.flatMap((group) => group.categories).find((category) => category.id === fuel)?.name,
        "$40.00"
      ]
    ])
    expect(
      editorView(page, {
        ...open,
        lines: [
          { category: "", memo: "", outflow: "", inflow: "1" },
          { category: "ready", memo: "", outflow: "1", inflow: "" }
        ]
      }).shares
    ).toMatchObject([
      { category: "Category", inflow: "$1.00" },
      { category: "Inflow: Ready to Assign", outflow: "$1.00" }
    ])

    const split: Transaction = {
      ...netflix,
      assignment: {
        _tag: "Split",
        lines: [
          { categoryId: groceries, memo: Memo.make("food"), amount: dollars(-10) },
          { categoryId: null, memo: Memo.make(""), amount: dollars(-5.99) },
          { categoryId: SampleBudget.categoryId(999), memo: Memo.make(""), amount: dollars(0) }
        ]
      }
    }

    const shown = shownFrom({ ...page, transactions: [split] }, initial).lines
    expect(shown.flatMap((line) => (line._tag === "Row" ? line.row.splits : []))).toMatchObject([
      { memo: "food", outflow: "$10.00", inflow: "" },
      { category: "Inflow: Ready to Assign", outflow: "$5.99" },
      { category: "Unknown Category", inflow: "$0.00" }
    ])
    expect(categoryKey(split.assignment)).toBe("split")
    expect(draftOf(split, SampleAccounts.accounts).lines).toEqual([
      { category: `category:${groceries}`, memo: "food", outflow: "10.00", inflow: "" },
      { category: "ready", memo: "", outflow: "5.99", inflow: "" },
      { category: `category:${SampleBudget.categoryId(999)}`, memo: "", outflow: "", inflow: "" }
    ])
  })
})

describe("closing an account", () => {
  const empty = { ...data, working: dollars(0) }
  const everywhere = { ...data, accountId: Option.none() }

  it("an account at $0.00 is closed, one holding money is refused with what it holds, and a closed one reopens", () => {
    const refused = update(initial, Message.PressedCloseAccount(), data)
    expect([refused.outMessage, refused.model.closeRefused]).toEqual([undefined, dollars(3959.51)])
    expect(Option.map(shownFrom(page, refused.model).closing, (closing) => closing.refused)).toEqual(
      Option.some("Main Checking holds $3,959.51. Bring it to $0.00 before closing it.")
    )
    const closed = update(refused.model, Message.PressedCloseAccount(), empty)
    expect([closed.outMessage, closed.model.closeRefused]).toEqual([
      OutMessage.CloseAccount({ accountId: checking }),
      null
    ])
    expect(update(refused.model, Message.PressedReopenAccount(), data)).toEqual({
      model: initial,
      outMessage: OutMessage.ReopenAccount({ accountId: checking })
    })
  })

  it("All Accounts has nothing to close, and the header knows whether the account is closed", () => {
    expect(update(initial, Message.PressedCloseAccount(), everywhere)).toEqual({ model: initial })
    expect(update(initial, Message.PressedReopenAccount(), everywhere)).toEqual({ model: initial })
    expect(shownFrom({ ...page, accountId: Option.none() }, initial).closing).toEqual(Option.none())
    expect(shownFrom(page, initial).closing).toEqual(Option.some({ closed: false, refused: null }))
    expect(shownFrom({ ...page, accountId: Option.some(SampleAccounts.accountId(5)) }, initial).closing).toEqual(
      Option.some({ closed: true, refused: null })
    )
    expect(shownFrom({ ...page, accountId: Option.some(SampleAccounts.accountId(99)) }, initial).closing).toEqual(
      Option.none()
    )
  })
})

describe("split rows in the register", () => {
  it("a split's lines can be hidden and shown again, and a scheduled entry to Ready to Assign has no group", () => {
    const hidden = run([Message.ToggledSplit({ transactionId: netflix.id })]).model
    expect(hidden.closedSplits).toEqual([netflix.id])
    expect(run([Message.ToggledSplit({ transactionId: netflix.id })], hidden).model.closedSplits).toEqual([])

    const inflow = {
      ...page,
      scheduled: page.scheduled.map((upcoming) => ({ ...upcoming, assignment: { _tag: "ReadyToAssign" as const } }))
    }

    expect(shownFrom(inflow, initial).scheduled.map((view) => view.category)).toContain("Inflow: Ready to Assign")
  })
})
