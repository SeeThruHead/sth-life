import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { CategoryId, AccountId, ScheduledTransactionId, TransactionId } from "../../../kernel/Ids.ts"
import { repeatChoiceFrom } from "../../../features/transactions/View.ts"
import type { Assignment } from "../../../domains/transactions/Transaction.ts"
import { AccountHeader } from "../../components/transactions/AccountHeader.ts"
import { AccountShell } from "../../components/transactions/AccountShell.ts"
import { ContextMenu } from "../../components/transactions/ContextMenu.ts"
import { Register } from "../../components/transactions/Register.ts"
import { Toolbar } from "../../components/transactions/Toolbar.ts"
import { EditorMessage, flagFrom } from "./editor.ts"
import { FocusEditor, KeepOnScreen } from "./mounts.ts"
import { categoryOptions, moveTargets, reconcileView, shownFrom } from "./props.ts"
import type { Page } from "./props.ts"
import { Message } from "./update.ts"
import type { MenuAction, Model } from "./update.ts"

export type Props = {
  readonly page: Page
  readonly ui: Model
  readonly history: { readonly canUndo: boolean; readonly canRedo: boolean }
  readonly phone?: boolean
}

const transaction = (id: string) => TransactionId.make(id)

const editor = (message: EditorMessage) => Message.GotEditor({ message })

const press = (action: MenuAction) => Message.PressedMenu({ action })

const assignmentOf = (key: string): Assignment =>
  key === "ready"
    ? { _tag: "ReadyToAssign" }
    : { _tag: "Category", categoryId: CategoryId.make(key.slice("category:".length)) }

const menu = (props: Props, h: HtmlBuilder<Message>): ReadonlyArray<Html> =>
  Option.match(props.ui.menu, {
    onNone: () => [],
    onSome: (open) =>
      ContextMenu(h, {
        x: open.x,
        y: open.y,
        submenu: open.submenu,
        memo: open.memo,
        categories: categoryOptions(props.page.groups).slice(1),
        accounts: moveTargets(props.page),
        messages: {
          open: (submenu) => Message.ChoseSubmenu({ submenu }),
          typedMemo: (text) => Message.TypedMenuMemo({ text }),
          saveMemo: press({ _tag: "Memo" }),
          cleared: press({ _tag: "Cleared" }),
          uncleared: press({ _tag: "Uncleared" }),
          duplicate: press({ _tag: "Duplicate" }),
          flag: (flag) => press({ _tag: "Flag", flag }),
          categorize: (key) => press({ _tag: "Categorize", assignment: assignmentOf(key) }),
          move: (accountId) => press({ _tag: "Move", accountId: AccountId.make(accountId) }),
          remove: press({ _tag: "Delete" }),
          close: Message.ClosedMenu(),
          stay: Message.Stayed(),
          place: KeepOnScreen()
        }
      })
  })

const addable = (shown: ReturnType<typeof shownFrom>): boolean => {
  if (Option.isSome(shown.adding)) return false

  return !Option.exists(shown.closing, (closing) => closing.closed)
}

export const page = (props: Props, h: HtmlBuilder<Message>): Html => {
  const shown = shownFrom(props.page, props.ui)

  return AccountShell(h, {
    menu: menu(props, h),
    header: AccountHeader(h, {
      name: shown.name,
      cleared: shown.cleared,
      uncleared: shown.uncleared,
      working: shown.working,
      onReconcile: Message.PressedReconcile(),
      closing: shown.closing,
      onCloseAccount: Message.PressedCloseAccount(),
      onReopenAccount: Message.PressedReopenAccount(),
      reconcile: reconcileView(props.page, props.ui),
      reconcileMessages: {
        yes: Message.AnsweredReconcile({ matches: true }),
        no: Message.AnsweredReconcile({ matches: false }),
        typed: (text) => Message.TypedBalance({ text }),
        left: Message.LeftBalance(),
        finish: Message.FinishedReconcile(),
        close: Message.ClosedReconcile(),
        stay: Message.Stayed(),
        place: KeepOnScreen()
      }
    }),
    toolbar: Toolbar(h, {
      accountName: shown.name,
      search: props.ui.search,
      onSearch: (text) => Message.Searched({ text }),
      onAdd: addable(shown) ? Option.some(Message.StartedAdding()) : Option.none(),
      history: { ...props.history, undo: Message.PressedUndo(), redo: Message.PressedRedo() }
    }),
    register: Register(h, {
      checked: shown.checked,
      warnings: shown.warnings,
      adding: shown.adding,
      lines: shown.lines,
      scheduled: shown.scheduled,
      compact: props.phone === true,
      messages: {
        clickRow: (id) => Message.ClickedRow({ transactionId: transaction(id) }),
        toggleSplit: (id) => Message.ToggledSplit({ transactionId: transaction(id) }),
        checkRow: (id) => Message.CheckedRow({ transactionId: transaction(id) }),
        checkAll: Message.CheckedAll(),
        holdKey: (key, held) => Message.HeldKey({ key, held }),
        openMenu: (id, x, y) => Message.OpenedMenu({ transactionId: transaction(id), x, y }),
        toggleCleared: (id) => Message.ToggledCleared({ transactionId: transaction(id) }),
        enter: (id) => Message.PressedEnter({ scheduleId: ScheduledTransactionId.make(id) }),
        escape: Message.PressedEscape(),
        stay: Message.Stayed(),
        editor: {
          date: (text) => editor(EditorMessage.TypedDate({ text })),
          payee: (text) => editor(EditorMessage.TypedPayee({ text })),
          category: (key) => editor(EditorMessage.ChoseCategory({ key })),
          memo: (text) => editor(EditorMessage.TypedMemo({ text })),
          outflow: (text) => editor(EditorMessage.TypedOutflow({ text })),
          inflow: (text) => editor(EditorMessage.TypedInflow({ text })),
          save: Message.SavedEdit({ andAnother: false }),
          saveAnother: Message.SavedEdit({ andAnother: true }),
          remove: Message.DeletedEdit(),
          flag: (value) => editor(EditorMessage.ChoseFlag({ flag: flagFrom(value) })),
          repeat: (value) => editor(EditorMessage.ChoseRepeat({ repeat: repeatChoiceFrom(value) })),
          lineCategory: (index, key) => editor(EditorMessage.ChoseLineCategory({ index, key })),
          lineMemo: (index, text) => editor(EditorMessage.TypedLineMemo({ index, text })),
          lineOutflow: (index, text) => editor(EditorMessage.TypedLineOutflow({ index, text })),
          lineInflow: (index, text) => editor(EditorMessage.TypedLineInflow({ index, text })),
          addLine: editor(EditorMessage.AddedLine()),
          openSplit: editor(EditorMessage.OpenedSplit()),
          closeSplit: editor(EditorMessage.ClosedSplit()),
          removeLine: (index) => editor(EditorMessage.RemovedLine({ index })),
          openPicker: (line) => editor(EditorMessage.OpenedPicker({ line })),
          closePicker: editor(EditorMessage.ClosedPicker()),
          search: (text) => editor(EditorMessage.SearchedCategories({ text })),
          chooseFirst: (orClose) => Message.ChoseFirstMatch({ orClose }),
          cancel: Message.CancelledEdit(),
          focus: FocusEditor()
        }
      }
    })
  })
}

export const view = defineView<Props, Message>(page)
