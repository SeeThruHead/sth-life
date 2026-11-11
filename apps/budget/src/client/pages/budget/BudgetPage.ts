import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Option } from "effect"
import { BudgetTable } from "../../components/budget/BudgetTable.ts"
import { HiddenCategories } from "../../components/budget/HiddenCategories.ts"
import { hiddenCategories } from "../../../domains/configuration/Category.ts"
import { CategoryBar, QuickFilters } from "../../components/budget/FilterBar.ts"
import { MonthHeader } from "../../components/budget/MonthHeader.ts"
import type { AssignOption } from "../../components/budget/MonthHeader.ts"
import { BudgetShell } from "../../components/budget/BudgetShell.ts"
import { BudgetSkeleton } from "../../components/budget/Skeleton.ts"
import { money } from "../../lib/format.ts"
import type { TableMessages } from "../../components/budget/BudgetTable.ts"
import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { FocusFirstControl, FocusInput, KeepOnScreen } from "./mounts.ts"
import {
  addingGroup,
  assignSheetFrom,
  coverFrom,
  editorChoices,
  escapeClears,
  headerFrom,
  inspectorFrom,
  overspentOf,
  tableFrom
} from "./props.ts"
import type { Header, InspectorShown, TargetShown } from "./props.ts"
import { Inspector } from "../../components/budget/Inspector.ts"
import { CoverPanel } from "../../components/budget/CoverPanel.ts"
import { AssignSheet } from "../../components/budget/AssignSheet.ts"
import type { ActionRow, InspectorProps, Snoozing, TargetBody } from "../../components/budget/Inspector.ts"
import { TargetEditor } from "../../components/budget/TargetEditor.ts"
import { TargetMessage } from "./target.ts"
import type { TargetDraft } from "./target.ts"
import type { AutoAssign } from "../../../domains/transactions/BudgetMonth.ts"
import type { Scope } from "./update.ts"
import { Message, shownData } from "./update.ts"
import type { Data, Model } from "./update.ts"

const category = (id: string) => CategoryId.make(id)

const group = (id: string) => CategoryGroupId.make(id)

const messages: TableMessages<Message> = {
  hide: (id) => Message.PressedHide({ categoryId: category(id) }),
  chooseOther: (key) => Message.ChoseMoveOther({ key }),
  toggleAll: Message.ToggledAllGroups(),
  checkAll: Message.CheckedAll(),
  toggleGroup: (id) => Message.ToggledGroup({ groupId: group(id) }),
  checkGroup: (id) => Message.CheckedGroup({ groupId: group(id) }),
  addCategory: (id) => Message.StartedAdding({ groupId: group(id) }),
  clickRow: (id) => Message.ClickedRow({ categoryId: category(id) }),
  checkRow: (id) => Message.CheckedRow({ categoryId: category(id) }),
  rename: (id) => Message.StartedRenaming({ categoryId: category(id) }),
  assign: (id) => Message.StartedAssigning({ categoryId: category(id) }),
  showActivity: (id) => Message.ShowedActivity({ categoryId: category(id) }),
  moveMoney: (id) => Message.ShowedMoveMoney({ categoryId: category(id) }),
  typed: (text) => Message.Typed({ text }),
  save: Message.Saved(),
  cancel: Message.Cancelled(),
  stay: Message.Stayed(),
  holdShift: (held) => Message.HeldShift({ held }),
  dragGroup: (id) => Message.StartedDrag({ drag: { _tag: "Group", groupId: group(id) } }),
  dragCategory: (id) => Message.StartedDrag({ drag: { _tag: "Category", categoryId: category(id) } }),
  overGroup: (id) => Message.DraggedOver({ drop: { _tag: "Group", groupId: group(id) } }),
  overCategory: (id, groupId) =>
    Message.DraggedOver({ drop: { _tag: "Category", categoryId: category(id), groupId: group(groupId) } }),
  drop: Message.Dropped(),
  endDrag: Message.EndedDrag(),
  focus: FocusInput(),
  place: KeepOnScreen()
}

export type ScreenProps = {
  readonly look: Look
  readonly data: Data
  readonly ui: Model
  readonly history: Option.Option<{ readonly canUndo: boolean; readonly canRedo: boolean }>
  readonly loading?: boolean
  readonly phone?: boolean
}

export const table = (props: ScreenProps, h: HtmlBuilder<Message>): Html =>
  BudgetTable(h, { ...tableFrom(shownData(props.data), props.ui), compact: props.phone === true, messages })

const hidden = (props: ScreenProps, h: HtmlBuilder<Message>): ReadonlyArray<Html> =>
  HiddenCategories(h, {
    open: props.ui.showingHidden,
    categories: hiddenCategories(props.data.groups),
    onToggle: Message.ToggledHidden(),
    onShow: (id) => Message.PressedShow({ categoryId: category(id) })
  })

const choice = (label: string, amount: string, onPress: Option.Option<Message>): AssignOption<Message> => ({
  label,
  amount,
  onPress
})

const when = (enabled: boolean, message: Message): Option.Option<Message> =>
  enabled ? Option.some(message) : Option.none()

const assignMenu = (menu: Header["assign"]) =>
  Option.map(menu, (open) => ({
    tab: open.tab,
    auto: [
      choice(
        "Underfunded",
        money(open.underfunded),
        when(open.underfunded > 0, Message.PressedAutoAssign({ kind: "underfunded", scope: "all" }))
      ),
      choice(
        "Assigned Last Month",
        open.assignedLastMonth,
        when(open.anyLastMonth, Message.PressedAutoAssign({ kind: "assignedLastMonth", scope: "all" }))
      ),
      choice(
        "Spent Last Month",
        open.spentLastMonth,
        when(open.anyLastMonth, Message.PressedAutoAssign({ kind: "spentLastMonth", scope: "all" }))
      )
    ],
    resets: [
      choice(
        "Reset Assigned Amounts",
        money(0),
        when(open.anyAssigned, Message.PressedAutoAssign({ kind: "resetAssigned", scope: "all" }))
      ),
      choice(
        "Reset Available Amounts",
        money(0),
        when(open.anyAvailable, Message.PressedAutoAssign({ kind: "resetAvailable", scope: "all" }))
      )
    ]
  }))

export const header = (props: ScreenProps, h: HtmlBuilder<Message>): Html => {
  const shown = headerFrom(props.data, props.ui)

  return MonthHeader(h, {
    look: props.look,
    month: shown.month,
    ready: shown.ready,
    negative: shown.negative,
    breakdown: shown.breakdown,
    assign: assignMenu(shown.assign),
    messages: {
      previous: Message.SteppedMonth({ step: -1 }),
      next: Message.SteppedMonth({ step: 1 }),
      toggleBreakdown: Message.ToggledBreakdown(),
      toggleAssign: Message.ToggledAssignMenu(),
      chooseTab: (tab) => Message.ChoseAssignTab({ tab }),
      close: Message.Cancelled(),
      stay: Message.Stayed(),
      place: KeepOnScreen()
    }
  })
}

const filters = (props: ScreenProps, h: HtmlBuilder<Message>): Html =>
  QuickFilters(h, {
    filter: props.ui.filter,
    overspent: overspentOf(props.data),
    onChoose: (filter) => Message.ChoseFilter({ filter }),
    onCover: Message.PressedCoverAll()
  })

const categoryBar = (props: ScreenProps, h: HtmlBuilder<Message>): Html =>
  CategoryBar(h, {
    search: props.ui.search,
    onSearch: (text) => Message.Searched({ text }),
    adding: addingGroup(props.ui),
    onAddGroup: Message.StartedAddingGroup(),
    typed: (text) => Message.Typed({ text }),
    save: Message.Saved(),
    cancel: Message.Cancelled(),
    stay: Message.Stayed(),
    focus: FocusInput(),
    place: KeepOnScreen(),
    history: Option.map(props.history, (history) => ({
      ...history,
      undo: Message.PressedUndo(),
      redo: Message.PressedRedo()
    }))
  })

const coverPanel = (props: ScreenProps, h: HtmlBuilder<Message>): ReadonlyArray<Html> =>
  Option.match(coverFrom(props.data, props.ui), {
    onNone: () => [],
    onSome: (shown) => [
      CoverPanel(h, {
        ...shown,
        onChoose: (key) => Message.ChoseCoverSource({ key }),
        onOpen: Message.OpenedCoverPicker(),
        onClosePicker: Message.ClosedCoverPicker(),
        chooseFirst: (orClose) => Message.ChoseFirstCover({ orClose }),
        onSearch: (text) => Message.SearchedCover({ text }),
        stay: Message.Stayed(),
        onCover: Message.Covered(),
        onClose: Message.Cancelled(),
        focus: FocusFirstControl()
      })
    ]
  })

const assignSheet = (props: ScreenProps, h: HtmlBuilder<Message>): ReadonlyArray<Html> => {
  if (props.phone !== true) return []

  return Option.match(assignSheetFrom(props.data, props.ui), {
    onNone: () => [],
    onSome: (shown) =>
      AssignSheet(h, {
        name: shown.name,
        available: shown.available,
        amount: shown.amount,
        typing: shown.typing,
        need: Option.map(shown.need, (text) => ({ text, onPress: Message.PressedNeed() })),
        snooze: Option.map(shown.snooze, (snoozed) => ({
          label: snoozed ? "Wake target" : "Snooze target",
          onPress: Message.PressedSnooze()
        })),
        onMove: Message.ShowedMoveMoney({ categoryId: shown.categoryId }),
        onDetails: Message.OpenedDetails(),
        onKey: (key) => Message.PressedKey({ key }),
        onDone: Message.Saved(),
        onCancel: Message.Cancelled()
      })
  })
}

const swipeMessages = {
  start: (x: number, y: number) => Message.StartedSwipe({ x, y }),
  end: (x: number, y: number) => Message.EndedSwipe({ x, y })
}

export const screen = (everything: ScreenProps, h: HtmlBuilder<Message>): Html => {
  const props = { ...everything, data: shownData(everything.data) }

  return BudgetShell(h, {
    header: header(props, h),
    filters: filters(props, h),
    bar: categoryBar(props, h),
    table: props.loading === true ? BudgetSkeleton(h) : table(props, h),
    below: props.loading === true ? [] : hidden(everything, h),
    overlays: [...coverPanel(props, h), ...assignSheet(props, h)],
    inspector: inspector(props, h),
    phone: props.phone === true,
    selecting: inspectorFrom(props.data, props.ui)._tag === "Selection",
    onEscape: escapeClears(props.ui) ? Option.some(Message.ClosedInspector()) : Option.none(),
    swipe: props.phone === true ? Option.some(swipeMessages) : Option.none()
  })
}

const target = (message: TargetMessage) => Message.GotTarget({ message })

const editor = (look: Look, draft: TargetDraft, saving: boolean, h: HtmlBuilder<Message>): Html =>
  TargetEditor(h, {
    look,
    saving,
    kind: draft.kind,
    amount: draft.amount,
    weekday: draft.weekday,
    dueDay: draft.dueDay,
    date: draft.date,
    next: draft.next,
    behavior: draft.behavior,
    canDelete: draft.existing,
    ...editorChoices(draft),
    messages: {
      kind: (kind) => target(TargetMessage.ChoseKind({ kind })),
      amount: (text) => target(TargetMessage.TypedAmount({ text })),
      leftAmount: target(TargetMessage.LeftAmount()),
      weekday: (weekday) => target(TargetMessage.ChoseWeekday({ weekday })),
      dueDay: (dueDay) => target(TargetMessage.ChoseDueDay({ dueDay })),
      date: (text) => target(TargetMessage.TypedDate({ text })),
      next: (next) => target(TargetMessage.ChoseNext({ next })),
      behavior: (behavior) => target(TargetMessage.ChoseBehavior({ behavior })),
      save: Message.SavedTarget(),
      cancel: Message.CancelledTarget(),
      remove: Message.DeletedTarget()
    }
  })

const body = (look: Look, shown: TargetShown, h: HtmlBuilder<Message>): TargetBody =>
  shown._tag === "Editing" ? { _tag: "Editing", editor: editor(look, shown.draft, shown.saving, h) } : shown

const snoozing = (shown: TargetShown): Option.Option<Snoozing<Message>> => {
  if (shown._tag !== "Shown") return Option.none()
  const { snoozed, month } = shown.snooze

  return Option.some({
    note: snoozed ? `Snoozed for ${month}: it asks for nothing this month.` : `Not needed in ${month}?`,
    label: snoozed ? "Wake" : "Snooze",
    onPress: Message.PressedSnooze()
  })
}

const auto = (label: string, amount: string, kind: AutoAssign, scope: Scope, enabled: boolean): ActionRow<Message> => ({
  label,
  amount,
  onPress: when(enabled, Message.PressedAutoAssign({ kind, scope }))
})

const section = (open: boolean, which: "target" | "auto" | "notes") => ({
  open,
  toggle: Message.ToggledSection({ section: which })
})

const fromShown = (look: Look, shown: InspectorShown, h: HtmlBuilder<Message>): InspectorProps<Message> => {
  if (shown._tag === "Summary")
    return {
      _tag: "Summary",
      totals: shown.totals,
      auto: section(shown.autoOpen, "auto"),
      autoRows: [
        auto("Underfunded", "", "underfunded", "all", shown.underfunded),
        auto("Assigned Last Month", "", "assignedLastMonth", "all", shown.lastMonth),
        auto("Spent Last Month", "", "spentLastMonth", "all", shown.spentLastMonth),
        { label: "Average Assigned", amount: "", onPress: Option.none() }
      ],
      actions: [
        auto("Reset Available Amounts", "", "resetAvailable", "all", shown.anyAvailable),
        auto("Reset Assigned Amounts", "", "resetAssigned", "all", shown.anyAssigned)
      ]
    }

  return {
    _tag: "Selection",
    title: shown.title,
    subtitle: shown.subtitle,
    onClose: Message.ClosedInspector(),
    totals: shown.totals,
    overspent: Option.map(shown.overspent, (over) => ({
      text: `Overspent by ${over.by}. Cover it so your other balances can be trusted.`,
      onCover: Message.PressedCover({ categoryId: over.categoryId })
    })),
    target: Option.map(shown.single, (single) => ({
      section: section(single.targetOpen, "target"),
      action:
        single.target._tag === "Editing"
          ? Option.none()
          : Option.some({ label: single.hasTarget ? "Edit" : "Create Target", onPress: Message.StartedTarget() }),
      body: body(look, single.target, h),
      snooze: snoozing(single.target)
    })),
    auto: section(shown.autoOpen, "auto"),
    autoRows: [
      auto("Underfunded", shown.underfunded, "underfunded", "selected", shown.underfunded !== ""),
      auto(
        "Assigned Last Month",
        shown.assignedLastMonth,
        "assignedLastMonth",
        "selected",
        shown.assignedLastMonth !== ""
      ),
      auto("Spent Last Month", shown.spentLastMonth, "spentLastMonth", "selected", shown.spentLastMonth !== "")
    ],
    resets: [
      auto("Reset Assigned to $0", "", "resetAssigned", "selected", shown.anyAssigned),
      auto("Reset Available to $0", "", "resetAvailable", "selected", shown.anyAvailable)
    ],
    notes: Option.map(shown.single, (single) => ({
      section: section(single.notesOpen, "notes"),
      text: single.note,
      onInput: (text: string) => Message.TypedNote({ text }),
      onLeave: Message.LeftNote()
    }))
  }
}

export const inspector = (props: ScreenProps, h: HtmlBuilder<Message>): Html =>
  Inspector(h, fromShown(props.look, inspectorFrom(props.data, props.ui), h))

export const screenView = defineView<ScreenProps, Message>(screen)
