import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { CategoryFields, CategoryNameInput } from "../../../domains/catalogue/Category.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { HabitConfig, HabitPatch, changes, isEmptyPatch } from "../../../domains/catalogue/Habit.ts"
import { Hue } from "../../../domains/catalogue/Hue.ts"
import type { Category } from "../../../domains/catalogue/Category.ts"
import type { Habit } from "../../../domains/catalogue/Habit.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, HabitId } from "../../../kernel/Ids.ts"
import * as Editor from "./editor/draft.ts"

const categoryForm = Form.make({ name: CategoryNameInput })

const CategoryDraft = Schema.Struct({ name: Form.Text, hue: Hue })
type CategoryDraft = typeof CategoryDraft.Type

export const Model = Schema.Struct({
  draft: Schema.Option(Editor.Draft),
  category: Schema.Option(CategoryDraft)
})
export type Model = typeof Model.Type

export const initial: Model = { draft: Option.none(), category: Option.none() }

export const Message = defineMessageUnion({
  OpenedHabit: { id: HabitId },
  StartedNew: {},
  Cancelled: {},
  Saved: {},
  Archived: {},
  LoggedToday: {},
  GotEditor: { message: Editor.Message },
  StartedCategory: {},
  ChangedCategoryName: { name: Schema.String },
  LeftCategoryName: {},
  ChoseCategoryHue: { hue: Hue },
  SavedCategory: {},
  CancelledCategory: {},
  CategoryAdded: { id: CategoryId, hue: Hue }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  CreateHabit: { config: HabitConfig },
  UpdateHabit: { habitId: HabitId, patch: HabitPatch },
  ArchiveHabit: { habitId: HabitId },
  LogToday: { habitId: HabitId },
  CreateCategory: { fields: CategoryFields }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Context = {
  readonly habits: ReadonlyArray<Habit>
  readonly categories: ReadonlyArray<Category>
  readonly today: Day
}

const opened = (model: Model, context: Context, id: HabitId): Model => ({
  ...model,
  draft: Option.map(Option.fromNullishOr(context.habits.find((habit) => habit.id === id)), Editor.fromHabit)
})

const saving = (draft: Editor.Draft, config: HabitConfig): { readonly outMessage?: OutMessage } => {
  if (draft.habitId === null) return { outMessage: OutMessage.CreateHabit({ config }) }
  const patch = draft.original === null ? config : changes(draft.original, config)
  if (isEmptyPatch(patch)) return {}

  return { outMessage: OutMessage.UpdateHabit({ habitId: draft.habitId, patch }) }
}

const saved = (model: Model): Return =>
  Option.match(model.draft, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = Editor.check(draft)

      return Option.match(checked.config, {
        onNone: () => ({ model: { ...model, draft: Option.some(checked.draft) } }),
        onSome: (config) => ({ model: { ...model, draft: Option.none() }, ...saving(draft, config) })
      })
    }
  })

const archived = (model: Model): Return => {
  const habitId = Option.flatMap(model.draft, (draft) => Option.fromNullishOr(draft.habitId))

  return Option.match(habitId, {
    onNone: () => ({ model: { ...model, draft: Option.none() } }),
    onSome: (id) => ({
      model: { ...model, draft: Option.none() },
      outMessage: OutMessage.ArchiveHabit({ habitId: id })
    })
  })
}

const loggedToday = (model: Model): Return => {
  const habitId = Option.flatMap(model.draft, (draft) => Option.fromNullishOr(draft.habitId))
  const closed = { ...model, draft: Option.none() }

  return Option.match(habitId, {
    onNone: () => ({ model: closed }),
    onSome: (id) => ({ model: closed, outMessage: OutMessage.LogToday({ habitId: id }) })
  })
}

const savedCategory = (model: Model): Return =>
  Option.match(model.category, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = categoryForm.submit(draft)

      return Option.match(checked.values, {
        onNone: () => ({ model: { ...model, category: Option.some(checked.draft) } }),
        onSome: ({ name }) => ({
          model: { ...model, category: Option.none() },
          outMessage: OutMessage.CreateCategory({ fields: { name, hue: draft.hue } })
        })
      })
    }
  })

const editCategory = (model: Model, change: (draft: CategoryDraft) => CategoryDraft): Model => ({
  ...model,
  category: Option.map(model.category, change)
})

export const update = (model: Model, message: Message, context: Context): Return =>
  Message.match<Return>(message, {
    OpenedHabit: ({ id }) => ({ model: opened(model, context, id) }),
    StartedNew: () => ({ model: { ...model, draft: Option.some(Editor.blank(context.categories, context.today)) } }),
    Cancelled: () => ({ model: { ...model, draft: Option.none() } }),
    Saved: () => saved(model),
    Archived: () => archived(model),
    LoggedToday: () => loggedToday(model),
    GotEditor: ({ message: child }) => ({
      model: { ...model, draft: Option.map(model.draft, (draft) => Editor.update(draft, child)) }
    }),
    StartedCategory: () => ({ model: { ...model, category: Option.some({ ...categoryForm.blank, hue: "sky" }) } }),
    ChangedCategoryName: ({ name }) => ({
      model: editCategory(model, (draft) => categoryForm.edit(draft, "name", name))
    }),
    LeftCategoryName: () => ({ model: editCategory(model, (draft) => categoryForm.leave(draft, "name")) }),
    ChoseCategoryHue: ({ hue }) => ({ model: editCategory(model, (draft) => ({ ...draft, hue })) }),
    SavedCategory: () => savedCategory(model),
    CancelledCategory: () => ({ model: { ...model, category: Option.none() } }),
    CategoryAdded: ({ id, hue }) => ({
      model: {
        ...model,
        draft: Option.map(model.draft, (draft) =>
          Editor.hasCategory(draft) ? draft : Editor.update(draft, Editor.Message.ChoseCategory({ id, hue }))
        )
      }
    })
  })
