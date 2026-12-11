import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { Point, swipeOf } from "@sth-life/framework/client/Swipe.ts"
import type { SwipeStep } from "@sth-life/framework/client/Swipe.ts"
import {
  CategoryName,
  CategoryNameInput,
  GroupName,
  GroupNameInput,
  categoriesOf,
  neededIn,
  shownGroups
} from "../../../domains/configuration/Category.ts"
import type { CategoryGroup } from "../../../domains/configuration/Category.ts"
import {
  Budgeted,
  KeypadKey,
  MovedAmount,
  assignedFrom,
  endKey,
  endOf,
  moveEnds,
  pressedKey,
  sameEnd,
  typedAmount
} from "../../../domains/transactions/Assigning.ts"
import { AutoAssign, monthOf, underfundedBy } from "../../../domains/transactions/BudgetMonth.ts"
import type { BudgetMonth } from "../../../domains/transactions/BudgetMonth.ts"
import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../../kernel/Money.ts"
import { Month } from "../../../kernel/Month.ts"
import type { Held } from "../../../domains/transactions/Assigning.ts"
import { moneyText } from "../../../kernel/MoneyInput.ts"
import { Target } from "../../../domains/configuration/Category.ts"
import { TargetDraft, TargetMessage, draftOf, edited, submitted } from "./target.ts"
import { chosenSource, coverGroups, coverMonths, covered, steppedFrom } from "./covering.ts"

const nameForm = Form.make({ name: CategoryNameInput })

const groupForm = Form.make({ name: GroupNameInput })

export const Filter = Schema.Literals(["all", "overspent", "underfunded", "available"])

export type Filter = typeof Filter.Type

export const AssignTab = Schema.Literals(["auto", "manually"])

export type AssignTab = typeof AssignTab.Type

export const Opened = Schema.Union([
  Schema.TaggedStruct("Closed", {}),
  Schema.TaggedStruct("Renaming", { categoryId: CategoryId, name: Form.Text }),
  Schema.TaggedStruct("Assigning", { categoryId: CategoryId, text: Schema.String }),
  Schema.TaggedStruct("Activity", { categoryId: CategoryId }),
  Schema.TaggedStruct("Moving", { categoryId: CategoryId, text: Schema.String, other: Schema.String }),
  Schema.TaggedStruct("Covering", {
    scope: Schema.NullOr(CategoryId),
    at: Schema.NullOr(Month),
    from: Schema.String,
    picking: Schema.Boolean,
    query: Schema.String
  }),
  Schema.TaggedStruct("Adding", { groupId: CategoryGroupId, name: Form.Text }),
  Schema.TaggedStruct("AddingGroup", { name: Form.Text }),
  Schema.TaggedStruct("Breakdown", {}),
  Schema.TaggedStruct("AssignMenu", { tab: AssignTab })
])

export type Opened = typeof Opened.Type

export const Section = Schema.Literals(["target", "auto", "notes"])

export type Section = typeof Section.Type

export const Inspector = Schema.Struct({
  closed: Schema.Array(Section),
  editing: Schema.Option(TargetDraft),
  note: Schema.Option(Schema.String)
})

export type Inspector = typeof Inspector.Type

const freshInspector: Inspector = { closed: ["notes"], editing: Option.none(), note: Option.none() }

export const Saving = Schema.NullOr(Schema.Literals(["opened", "target"]))

export type Saving = typeof Saving.Type

export const Scope = Schema.Literals(["all", "selected"])

export type Scope = typeof Scope.Type

export const Drag = Schema.Union([
  Schema.TaggedStruct("Group", { groupId: CategoryGroupId }),
  Schema.TaggedStruct("Category", { categoryId: CategoryId })
])

export type Drag = typeof Drag.Type

export const Drop = Schema.Union([
  Schema.TaggedStruct("Group", { groupId: CategoryGroupId }),
  Schema.TaggedStruct("Category", { categoryId: CategoryId, groupId: CategoryGroupId })
])

export type Drop = typeof Drop.Type

export const Model = Schema.Struct({
  collapsed: Schema.Array(CategoryGroupId),
  selected: Schema.Array(CategoryId),
  shift: Schema.Boolean,
  opened: Opened,
  filter: Filter,
  search: Schema.String,
  inspector: Inspector,
  dragging: Schema.Option(Drag),
  over: Schema.Option(Drop),
  showingHidden: Schema.Boolean,
  swipe: Schema.Option(Point),
  saving: Saving
})

export type Model = typeof Model.Type

export const initial: Model = {
  collapsed: [],
  selected: [],
  shift: false,
  opened: { _tag: "Closed" },
  filter: "all",
  search: "",
  inspector: freshInspector,
  dragging: Option.none(),
  over: Option.none(),
  showingHidden: false,
  swipe: Option.none(),
  saving: null
}

export const Message = defineMessageUnion({
  ToggledAllGroups: {},
  CheckedAll: {},
  ToggledGroup: { groupId: CategoryGroupId },
  CheckedGroup: { groupId: CategoryGroupId },
  StartedAdding: { groupId: CategoryGroupId },
  ClickedRow: { categoryId: CategoryId },
  CheckedRow: { categoryId: CategoryId },
  StartedRenaming: { categoryId: CategoryId },
  StartedAssigning: { categoryId: CategoryId },
  ShowedActivity: { categoryId: CategoryId },
  ShowedMoveMoney: { categoryId: CategoryId },
  ChoseMoveOther: { key: Schema.String },
  PressedCoverAll: {},
  PressedCover: { categoryId: CategoryId },
  ChoseCoverSource: { key: Schema.String },
  SteppedCoverMonth: { step: Schema.Literals([-1, 1]) },
  StartedSwipe: { x: Schema.Finite, y: Schema.Finite },
  EndedSwipe: { x: Schema.Finite, y: Schema.Finite },
  ChoseFirstCover: { orClose: Schema.Boolean },
  OpenedCoverPicker: {},
  ClosedCoverPicker: {},
  SearchedCover: { text: Schema.String },
  Covered: {},
  Typed: { text: Schema.String },
  Saved: {},
  SaveLanded: {},
  SaveFailed: {},
  Cancelled: {},
  PressedHide: { categoryId: CategoryId },
  ToggledHidden: {},
  PressedShow: { categoryId: CategoryId },
  Stayed: {},
  HeldShift: { held: Schema.Boolean },
  Focused: {},
  Placed: {},
  ClosedInspector: {},
  SteppedMonth: { step: Schema.Literals([-1, 1]) },
  ToggledBreakdown: {},
  ToggledAssignMenu: {},
  ChoseAssignTab: { tab: AssignTab },
  PressedAutoAssign: { kind: AutoAssign, scope: Scope },
  ToggledSection: { section: Section },
  StartedTarget: {},
  GotTarget: { message: TargetMessage },
  SavedTarget: {},
  CancelledTarget: {},
  DeletedTarget: {},
  PressedSnooze: {},
  PressedKey: { key: KeypadKey },
  PressedNeed: {},
  OpenedDetails: {},
  TypedNote: { text: Schema.String },
  LeftNote: {},
  ChoseFilter: { filter: Filter },
  Searched: { text: Schema.String },
  StartedAddingGroup: {},
  PressedUndo: {},
  PressedRedo: {},
  StartedDrag: { drag: Drag },
  DraggedOver: { drop: Drop },
  Dropped: {},
  EndedDrag: {}
})

export type Message = typeof Message.Type

export const Move = Schema.Struct({ from: Budgeted, to: Budgeted, amount: MovedAmount })

export type Move = typeof Move.Type

export { AutoAssign }

export const OutMessage = defineMessageUnion({
  Assign: { categoryId: CategoryId, amount: Milliunits },
  MoveMoney: { move: Move },
  Cover: { moves: Schema.Array(Move), fromMonth: Schema.NullOr(Month) },
  Rename: { categoryId: CategoryId, name: CategoryName },
  SetHidden: { categoryId: CategoryId, hidden: Schema.Boolean },
  AddCategory: { groupId: CategoryGroupId, name: CategoryName },
  AddGroup: { name: GroupName },
  StepMonth: { step: Schema.Literals([-1, 1]) },
  AutoAssign: { kind: AutoAssign, categoryIds: Schema.Array(CategoryId) },
  SaveTarget: { categoryId: CategoryId, target: Schema.NullOr(Target) },
  SnoozeTarget: { categoryId: CategoryId, month: Schema.NullOr(Month) },
  SaveNote: { categoryId: CategoryId, note: Schema.String },
  Undo: {},
  Redo: {},
  MoveGroup: { groupId: CategoryGroupId, before: Schema.NullOr(CategoryGroupId) },
  MoveCategory: { categoryId: CategoryId, groupId: CategoryGroupId, before: Schema.NullOr(CategoryId) }
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Data = {
  readonly groups: ReadonlyArray<CategoryGroup>
  readonly month: BudgetMonth
  readonly ahead: ReadonlyArray<Held>
}

const closed: Opened = { _tag: "Closed" }

const keptOpen = (model: Model, saving: Exclude<Saving, null>, outMessage: OutMessage): Return => ({
  model: { ...model, saving },
  outMessage
})

const closedAfterSave = (model: Model): Model => {
  if (model.saving === "opened") return { ...model, opened: closed, saving: null }

  if (model.saving === "target")
    return { ...model, inspector: { ...model.inspector, editing: Option.none() }, saving: null }

  return model
}

const without = <A>(list: ReadonlyArray<A>, item: A): ReadonlyArray<A> => list.filter((entry) => entry !== item)

const toggled = <A>(list: ReadonlyArray<A>, item: A): ReadonlyArray<A> =>
  list.includes(item) ? without(list, item) : [...list, item]

const allIds = (data: Data): ReadonlyArray<CategoryId> => categoriesOf(data.groups).map((category) => category.id)

const groupIds = (data: Data, groupId: CategoryGroupId): ReadonlyArray<CategoryId> =>
  data.groups
    .filter((group) => group.id === groupId)
    .flatMap((group) => group.categories.map((category) => category.id))

export const isAllSelected = (model: Model, ids: ReadonlyArray<CategoryId>): boolean =>
  ids.length > 0 && ids.every((id) => model.selected.includes(id))

const range = (data: Data, anchor: CategoryId, target: CategoryId): ReadonlyArray<CategoryId> => {
  const ids = allIds(data)
  const from = ids.indexOf(anchor)
  const to = ids.indexOf(target)

  return ids.slice(Math.min(from, to), Math.max(from, to) + 1)
}

const clicked = (model: Model, data: Data, categoryId: CategoryId): Model => {
  const anchor = model.selected[0]

  if (!model.shift || anchor === undefined) return { ...model, selected: [categoryId] }

  return { ...model, selected: [anchor, ...without(range(data, anchor, categoryId), anchor)] }
}

const checkedGroup = (model: Model, data: Data, groupId: CategoryGroupId): Model => {
  const ids = groupIds(data, groupId)

  if (isAllSelected(model, ids)) return { ...model, selected: model.selected.filter((id) => !ids.includes(id)) }

  return { ...model, selected: [...model.selected, ...ids.filter((id) => !model.selected.includes(id))] }
}

const toggledAllGroups = (model: Model, data: Data): Model =>
  model.collapsed.length === data.groups.length
    ? { ...model, collapsed: [] }
    : { ...model, collapsed: data.groups.map((group) => group.id) }

const typed = (model: Model, text: string): Model => {
  const opened = model.opened

  switch (opened._tag) {
    case "Renaming":
      return { ...model, opened: nameForm.edit(opened, "name", text) }
    case "Adding":
      return { ...model, opened: nameForm.edit(opened, "name", text) }
    case "AddingGroup":
      return { ...model, opened: groupForm.edit(opened, "name", text) }
    case "Assigning":
      return { ...model, opened: { ...opened, text: typedAmount(text) } }
    case "Moving":
      return { ...model, opened: { ...opened, text: typedAmount(text) } }
    default:
      return model
  }
}

const named = (
  model: Model,
  opened: Extract<Opened, { readonly _tag: "Renaming" | "Adding" }>,
  out: (name: CategoryName) => OutMessage
): Return => {
  const checked = nameForm.submit(opened)

  return Option.match(checked.values, {
    onNone: () => ({ model: { ...model, opened: checked.draft } }),
    onSome: ({ name }) => keptOpen({ ...model, opened: checked.draft }, "opened", out(name))
  })
}

const groupNamed = (model: Model, opened: Extract<Opened, { readonly _tag: "AddingGroup" }>): Return => {
  const checked = groupForm.submit(opened)

  return Option.match(checked.values, {
    onNone: () => ({ model: { ...model, opened: checked.draft } }),
    onSome: ({ name }) => keptOpen({ ...model, opened: checked.draft }, "opened", OutMessage.AddGroup({ name }))
  })
}

const assigned = (model: Model, data: Data, opened: Extract<Opened, { readonly _tag: "Assigning" }>): Return => {
  const current = monthOf(data.month, opened.categoryId).assigned
  const amount = assignedFrom(opened.text, current)
  const next = { ...model, opened: closed }

  if (opened.text.trim() === "") return { model: next }

  if (Option.isNone(amount) || amount.value === current) return { model: next }

  return keptOpen(model, "opened", OutMessage.Assign({ categoryId: opened.categoryId, amount: amount.value }))
}

const saved = (model: Model, data: Data): Return => {
  const opened = model.opened

  switch (opened._tag) {
    case "Renaming":
      return named(model, opened, (name) => OutMessage.Rename({ categoryId: opened.categoryId, name }))
    case "Adding":
      return named(model, opened, (name) => OutMessage.AddCategory({ groupId: opened.groupId, name }))
    case "AddingGroup":
      return groupNamed(model, opened)
    case "Assigning":
      return assigned(model, data, opened)
    case "Moving":
      return moved(model, data, opened)
    default:
      return { model }
  }
}

const opening = (model: Model, opened: Opened): Model => ({ ...model, opened, saving: null })

const renaming = (model: Model, data: Data, categoryId: CategoryId): Model => {
  const name = categoriesOf(data.groups).find((category) => category.id === categoryId)?.name ?? ""

  return opening(model, { _tag: "Renaming", categoryId, name: Form.filled(name) })
}

const sameToggle = (model: Model, categoryId: CategoryId): Model => {
  const opened = model.opened

  if (opened._tag === "Activity" && opened.categoryId === categoryId) return opening(model, closed)

  return opening(model, { _tag: "Activity", categoryId })
}

const choseSource = (model: Model, key: string): Model =>
  model.opened._tag === "Covering"
    ? { ...model, opened: { ...model.opened, from: key, picking: false, query: "" } }
    : model

const steppedCover = (model: Model, data: Data, step: -1 | 1): Model => {
  if (model.opened._tag !== "Covering") return model
  const at = steppedFrom(coverMonths(data), model.opened.at ?? data.month.month, step)

  if (at === undefined) return model

  return {
    ...model,
    opened: { ...model.opened, at: at === data.month.month ? null : at, from: "", picking: false, query: "" }
  }
}

const swiped = (model: Model, data: Data, end: Point): Return => {
  const ended = { ...model, swipe: Option.none() }

  const step: SwipeStep = Option.match(model.swipe, {
    onNone: (): SwipeStep => 0,
    onSome: (start) => swipeOf(start, end)
  })

  if (step === 0) return { model: ended }

  if (model.opened._tag === "Covering") return { model: steppedCover(ended, data, step) }

  return { model: ended, outMessage: OutMessage.StepMonth({ step }) }
}

const coverPicker = (model: Model, picking: boolean, query: string): Model =>
  model.opened._tag === "Covering" ? { ...model, opened: { ...model.opened, picking, query } } : model

const firstCover = (model: Model, data: Data, orClose: boolean): Model => {
  if (model.opened._tag !== "Covering") return model

  if (model.opened.query === "") return orClose ? coverPicker(model, false, "") : model
  const { at, query, from } = model.opened
  const first = coverGroups(data, at, query, chosenSource(data, at, from)?.key ?? "")[0]?.items[0]

  if (first !== undefined) return choseSource(model, first.value)

  return orClose ? coverPicker(model, false, "") : model
}

const coveredOut = (model: Model, data: Data): Return => {
  const opened = model.opened

  if (opened._tag !== "Covering") return { model }
  const cover = covered(data, opened.scope, opened.at, opened.from)
  const next = cover.done ? opening(model, closed) : { ...model, opened: { ...opened, from: "" } }

  if (cover.moves.length === 0) return { model: next }

  const outMessage = OutMessage.Cover({
    moves: cover.moves.map((move) => ({ ...move, amount: MovedAmount.make(move.amount) })),
    fromMonth: opened.at
  })

  return cover.done ? keptOpen(model, "opened", outMessage) : { model: next, outMessage }
}

const movingOpen = (model: Model, data: Data, categoryId: CategoryId): Model => {
  const opened = model.opened

  if (opened._tag === "Moving" && opened.categoryId === categoryId) return opening(model, closed)
  const available = monthOf(data.month, categoryId).available

  if (available < 0)
    return opening(model, { _tag: "Covering", scope: categoryId, at: null, from: "", picking: false, query: "" })

  return opening(model, {
    _tag: "Moving",
    categoryId,
    text: moneyText(milliunits(Math.abs(available))),
    other: endKey({ _tag: "ReadyToAssign" })
  })
}

const moved = (model: Model, data: Data, opened: Extract<Opened, { readonly _tag: "Moving" }>): Return => {
  const available = monthOf(data.month, opened.categoryId).available
  const amount = assignedFrom(opened.text, milliunits(Math.abs(available)))
  const next = { ...model, opened: closed }
  const ends = moveEnds(available, opened.categoryId, endOf(opened.other))

  if (Option.isNone(amount) || amount.value <= 0) return { model: next }

  if (sameEnd(ends.from, ends.to)) return { model: next }

  return keptOpen(model, "opened", OutMessage.MoveMoney({ move: { ...ends, amount: MovedAmount.make(amount.value) } }))
}

const choseOther = (model: Model, key: string): Model =>
  model.opened._tag === "Moving" ? { ...model, opened: { ...model.opened, other: key } } : model

const toggledOpen = (model: Model, opened: Opened): Model =>
  opening(model, model.opened._tag === opened._tag ? closed : opened)

const out = (model: Model, message: OutMessage): Return => ({ model: opening(model, closed), outMessage: message })

const withInspector = (model: Model, change: Partial<Inspector>): Model => ({
  ...model,
  inspector: { ...model.inspector, ...change }
})

const single = (model: Model): Option.Option<CategoryId> =>
  model.selected.length === 1 ? Option.fromNullishOr(model.selected[0]) : Option.none()

const singleTarget = (model: Model, data: Data): Target | null =>
  Option.match(single(model), {
    onNone: () => null,
    onSome: (id) => categoriesOf(data.groups).find((category) => category.id === id)?.target ?? null
  })

const targetOut = (model: Model, target: Target | null): Return =>
  Option.match(single(model), {
    onNone: () => ({ model }),
    onSome: (categoryId) => keptOpen(model, "target", OutMessage.SaveTarget({ categoryId, target }))
  })

const assigningId = (model: Model): Option.Option<CategoryId> =>
  model.opened._tag === "Assigning" ? Option.some(model.opened.categoryId) : Option.none()

const keyed = (model: Model, key: KeypadKey): Model =>
  model.opened._tag === "Assigning"
    ? { ...model, opened: { ...model.opened, text: pressedKey(model.opened.text, key) } }
    : model

const filled = (model: Model, data: Data): Return =>
  Option.match(assigningId(model), {
    onNone: () => ({ model }),
    onSome: (categoryId) => {
      const next = { ...model, opened: closed }
      const category = categoriesOf(data.groups).find((each) => each.id === categoryId)
      const entry = monthOf(data.month, categoryId)
      const short = category === undefined ? 0 : underfundedBy(neededIn(category, data.month.month), entry)

      if (short <= 0) return { model: next }

      return keptOpen(model, "opened", OutMessage.Assign({ categoryId, amount: milliunits(entry.assigned + short) }))
    }
  })

const details = (model: Model): Model =>
  Option.match(assigningId(model), {
    onNone: () => model,
    onSome: (categoryId) => ({ ...model, opened: closed, selected: [categoryId] })
  })

const snoozedTarget = (model: Model, data: Data): Return =>
  Option.match(
    Option.orElse(assigningId(model), () => single(model)),
    {
      onNone: () => ({ model }),
      onSome: (categoryId) => {
        const category = categoriesOf(data.groups).find((each) => each.id === categoryId)
        const month = data.month.month

        return {
          model,
          outMessage: OutMessage.SnoozeTarget({ categoryId, month: category?.snoozed === month ? null : month })
        }
      }
    }
  )

const savedTarget = (model: Model): Return =>
  Option.match(model.inspector.editing, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = submitted(draft)

      return Option.match(checked.target, {
        onNone: () => ({ model: withInspector(model, { editing: Option.some(checked.draft) }) }),
        onSome: (target) => targetOut(model, target)
      })
    }
  })

const leftNote = (model: Model): Return => {
  const note = model.inspector.note
  const categoryId = single(model)

  if (Option.isNone(note) || Option.isNone(categoryId)) return { model }

  return {
    model: withInspector(model, { note: Option.none() }),
    outMessage: OutMessage.SaveNote({ categoryId: categoryId.value, note: note.value })
  }
}

const selecting = (before: Model, after: Return): Return =>
  after.model.selected === before.selected ? after : { ...after, model: { ...after.model, inspector: freshInspector } }

const dropEquivalence = Schema.toEquivalence(Drop)

const firstIn = (data: Data, groupId: CategoryGroupId): CategoryId | null =>
  data.groups.find((group) => group.id === groupId)?.categories[0]?.id ?? null

const movement = (data: Data, drag: Drag, drop: Drop): Option.Option<OutMessage> => {
  if (drag._tag === "Group") {
    const target = drop.groupId

    return target === drag.groupId
      ? Option.none()
      : Option.some(OutMessage.MoveGroup({ groupId: drag.groupId, before: target }))
  }

  if (drop._tag === "Group")
    return Option.some(
      OutMessage.MoveCategory({
        categoryId: drag.categoryId,
        groupId: drop.groupId,
        before: firstIn(data, drop.groupId)
      })
    )

  return drop.categoryId === drag.categoryId
    ? Option.none()
    : Option.some(
        OutMessage.MoveCategory({ categoryId: drag.categoryId, groupId: drop.groupId, before: drop.categoryId })
      )
}

const dropped = (model: Model, data: Data): Return => {
  const done = { ...model, dragging: Option.none(), over: Option.none() }
  const move = Option.flatMap(Option.all([model.dragging, model.over]), ([drag, drop]) => movement(data, drag, drop))

  return Option.match(move, { onNone: () => ({ model: done }), onSome: (outMessage) => ({ model: done, outMessage }) })
}

const sameDrop = (left: Option.Option<Drop>, right: Drop): boolean =>
  Option.exists(left, (drop) => dropEquivalence(drop, right))

export const shownData = <D extends Data>(data: D): D => ({ ...data, groups: shownGroups(data.groups) })

export const update = (model: Model, message: Message, data: Data): Return =>
  selecting(model, respond(model, message, shownData(data)))

const respond = (model: Model, message: Message, data: Data): Return =>
  Message.match<Return>(message, {
    ToggledAllGroups: () => ({ model: toggledAllGroups(model, data) }),
    CheckedAll: () => ({ model: { ...model, selected: isAllSelected(model, allIds(data)) ? [] : allIds(data) } }),
    ToggledGroup: ({ groupId }) => ({ model: { ...model, collapsed: toggled(model.collapsed, groupId) } }),
    CheckedGroup: ({ groupId }) => ({ model: checkedGroup(model, data, groupId) }),
    StartedAdding: ({ groupId }) => ({ model: opening(model, { _tag: "Adding", groupId, name: Form.blank }) }),
    ClickedRow: ({ categoryId }) => ({ model: clicked(model, data, categoryId) }),
    CheckedRow: ({ categoryId }) => ({ model: { ...model, selected: toggled(model.selected, categoryId) } }),
    StartedRenaming: ({ categoryId }) => ({ model: renaming(model, data, categoryId) }),
    StartedAssigning: ({ categoryId }) => ({ model: opening(model, { _tag: "Assigning", categoryId, text: "" }) }),
    ShowedActivity: ({ categoryId }) => ({ model: sameToggle(model, categoryId) }),
    ShowedMoveMoney: ({ categoryId }) => ({ model: movingOpen(model, data, categoryId) }),
    PressedCoverAll: () => ({
      model: opening(model, { _tag: "Covering", scope: null, at: null, from: "", picking: false, query: "" })
    }),
    PressedCover: ({ categoryId }) => ({
      model: {
        ...opening(model, { _tag: "Covering", scope: categoryId, at: null, from: "", picking: false, query: "" }),
        selected: []
      }
    }),
    ChoseCoverSource: ({ key }) => ({ model: choseSource(model, key) }),
    SteppedCoverMonth: ({ step }) => ({ model: steppedCover(model, data, step) }),
    StartedSwipe: ({ x, y }) => ({ model: { ...model, swipe: Option.some({ x, y }) } }),
    EndedSwipe: ({ x, y }) => swiped(model, data, { x, y }),
    ChoseFirstCover: ({ orClose }) => ({ model: firstCover(model, data, orClose) }),
    OpenedCoverPicker: () => ({ model: coverPicker(model, true, "") }),
    ClosedCoverPicker: () => ({ model: coverPicker(model, false, "") }),
    SearchedCover: ({ text }) => ({ model: coverPicker(model, true, text) }),
    Covered: () => coveredOut(model, data),
    ChoseMoveOther: ({ key }) => ({ model: choseOther(model, key) }),
    Typed: ({ text }) => ({ model: typed(model, text) }),
    Saved: () => (model.saving === null ? saved(model, data) : { model }),
    SaveLanded: () => ({ model: closedAfterSave(model) }),
    SaveFailed: () => ({ model: { ...model, saving: null } }),
    Cancelled: () => ({ model: opening(model, closed) }),
    PressedHide: ({ categoryId }) => ({
      model: { ...opening(model, closed), selected: model.selected.filter((id) => id !== categoryId) },
      outMessage: OutMessage.SetHidden({ categoryId, hidden: true })
    }),
    ToggledHidden: () => ({ model: { ...model, showingHidden: !model.showingHidden } }),
    PressedShow: ({ categoryId }) => ({ model, outMessage: OutMessage.SetHidden({ categoryId, hidden: false }) }),
    Stayed: () => ({ model }),
    HeldShift: ({ held }) => ({ model: { ...model, shift: held } }),
    Focused: () => ({ model }),
    Placed: () => ({ model }),
    ClosedInspector: () => ({ model: { ...model, selected: [] } }),
    SteppedMonth: ({ step }) => ({ model, outMessage: OutMessage.StepMonth({ step }) }),
    ToggledBreakdown: () => ({ model: toggledOpen(model, { _tag: "Breakdown" }) }),
    ToggledAssignMenu: () => ({ model: toggledOpen(model, { _tag: "AssignMenu", tab: "auto" }) }),
    ChoseAssignTab: ({ tab }) => ({ model: opening(model, { _tag: "AssignMenu", tab }) }),
    PressedAutoAssign: ({ kind, scope }) =>
      out(model, OutMessage.AutoAssign({ kind, categoryIds: scope === "all" ? allIds(data) : model.selected })),
    ToggledSection: ({ section }) => ({
      model: withInspector(model, { closed: toggled(model.inspector.closed, section) })
    }),
    StartedTarget: () => ({
      model: { ...withInspector(model, { editing: Option.some(draftOf(singleTarget(model, data))) }), saving: null }
    }),
    GotTarget: ({ message: child }) => ({
      model: withInspector(model, { editing: Option.map(model.inspector.editing, (draft) => edited(draft, child)) })
    }),
    SavedTarget: () => (model.saving === null ? savedTarget(model) : { model }),
    PressedSnooze: () => snoozedTarget(model, data),
    PressedKey: ({ key }) => ({ model: keyed(model, key) }),
    PressedNeed: () => filled(model, data),
    OpenedDetails: () => ({ model: details(model) }),
    CancelledTarget: () => ({ model: withInspector(model, { editing: Option.none() }) }),
    DeletedTarget: () => targetOut(model, null),
    TypedNote: ({ text }) => ({ model: withInspector(model, { note: Option.some(text) }) }),
    LeftNote: () => leftNote(model),
    ChoseFilter: ({ filter }) => ({ model: { ...model, filter } }),
    Searched: ({ text }) => ({ model: { ...model, search: text } }),
    StartedAddingGroup: () => ({ model: opening(model, { _tag: "AddingGroup", name: Form.blank }) }),
    PressedUndo: () => ({ model, outMessage: OutMessage.Undo() }),
    PressedRedo: () => ({ model, outMessage: OutMessage.Redo() }),
    StartedDrag: ({ drag }) => ({ model: { ...model, dragging: Option.some(drag), over: Option.none() } }),
    DraggedOver: ({ drop }) =>
      sameDrop(model.over, drop) ? { model } : { model: { ...model, over: Option.some(drop) } },
    Dropped: () => dropped(model, data),
    EndedDrag: () => ({ model: { ...model, dragging: Option.none(), over: Option.none() } })
  })
