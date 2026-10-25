import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { CategoryName, CategoryNameInput, categoriesOf } from "../../../domains/configuration/Category.ts"
import type { CategoryGroup } from "../../../domains/configuration/Category.ts"
import { assignedFrom, typedAmount } from "../../../domains/transactions/Assigning.ts"
import { monthOf } from "../../../domains/transactions/BudgetMonth.ts"
import type { BudgetMonth } from "../../../domains/transactions/BudgetMonth.ts"
import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { Milliunits } from "../../../kernel/Money.ts"

const nameForm = Form.make({ name: CategoryNameInput })

export const Opened = Schema.Union([
  Schema.TaggedStruct("Closed", {}),
  Schema.TaggedStruct("Renaming", { categoryId: CategoryId, name: Form.Text }),
  Schema.TaggedStruct("Assigning", { categoryId: CategoryId, text: Schema.String }),
  Schema.TaggedStruct("Activity", { categoryId: CategoryId }),
  Schema.TaggedStruct("Moving", { categoryId: CategoryId }),
  Schema.TaggedStruct("Adding", { groupId: CategoryGroupId, name: Form.Text })
])
export type Opened = typeof Opened.Type

export const Model = Schema.Struct({
  collapsed: Schema.Array(CategoryGroupId),
  selected: Schema.Array(CategoryId),
  shift: Schema.Boolean,
  opened: Opened
})
export type Model = typeof Model.Type

export const initial: Model = { collapsed: [], selected: [], shift: false, opened: { _tag: "Closed" } }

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
  Typed: { text: Schema.String },
  Saved: {},
  Cancelled: {},
  Stayed: {},
  HeldShift: { held: Schema.Boolean },
  Focused: {},
  ClosedInspector: {}
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Assign: { categoryId: CategoryId, amount: Milliunits },
  Rename: { categoryId: CategoryId, name: CategoryName },
  AddCategory: { groupId: CategoryGroupId, name: CategoryName }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Data = { readonly groups: ReadonlyArray<CategoryGroup>; readonly month: BudgetMonth }

const closed: Opened = { _tag: "Closed" }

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
    case "Assigning":
      return { ...model, opened: { ...opened, text: typedAmount(text) } }
    default:
      return model
  }
}

const named = (
  model: Model,
  opened: Extract<Opened, { readonly name: Form.Text }>,
  out: (name: CategoryName) => OutMessage
): Return => {
  const checked = nameForm.submit(opened)

  return Option.match(checked.values, {
    onNone: () => ({ model: { ...model, opened: checked.draft } }),
    onSome: ({ name }) => ({ model: { ...model, opened: closed }, outMessage: out(name) })
  })
}

const assigned = (model: Model, data: Data, opened: Extract<Opened, { readonly _tag: "Assigning" }>): Return => {
  const current = monthOf(data.month, opened.categoryId).assigned
  const amount = assignedFrom(opened.text, current)
  const next = { ...model, opened: closed }
  if (Option.isNone(amount) || amount.value === current) return { model: next }

  return { model: next, outMessage: OutMessage.Assign({ categoryId: opened.categoryId, amount: amount.value }) }
}

const saved = (model: Model, data: Data): Return => {
  const opened = model.opened
  switch (opened._tag) {
    case "Renaming":
      return named(model, opened, (name) => OutMessage.Rename({ categoryId: opened.categoryId, name }))
    case "Adding":
      return named(model, opened, (name) => OutMessage.AddCategory({ groupId: opened.groupId, name }))
    case "Assigning":
      return assigned(model, data, opened)
    default:
      return { model }
  }
}

const opening = (model: Model, opened: Opened): Model => ({ ...model, opened })

const renaming = (model: Model, data: Data, categoryId: CategoryId): Model => {
  const name = categoriesOf(data.groups).find((category) => category.id === categoryId)?.name ?? ""

  return opening(model, { _tag: "Renaming", categoryId, name: Form.filled(name) })
}

const sameToggle = (model: Model, tag: "Activity" | "Moving", categoryId: CategoryId): Model => {
  const opened = model.opened
  if (opened._tag === tag && opened.categoryId === categoryId) return opening(model, closed)

  return opening(model, { _tag: tag, categoryId })
}

export const update = (model: Model, message: Message, data: Data): Return =>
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
    ShowedActivity: ({ categoryId }) => ({ model: sameToggle(model, "Activity", categoryId) }),
    ShowedMoveMoney: ({ categoryId }) => ({ model: sameToggle(model, "Moving", categoryId) }),
    Typed: ({ text }) => ({ model: typed(model, text) }),
    Saved: () => saved(model, data),
    Cancelled: () => ({ model: opening(model, closed) }),
    Stayed: () => ({ model }),
    HeldShift: ({ held }) => ({ model: { ...model, shift: held } }),
    Focused: () => ({ model }),
    ClosedInspector: () => ({ model: { ...model, selected: [] } })
  })
