import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { CategoryFields, CategoryNameInput } from "@sth-life/habits-domain/catalogue/Category.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { RewardDraft, newDraft, rewardForm } from "./reward.ts"
import { HabitConfig, HabitPatch, changes, isEmptyPatch } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"
import type { Category } from "@sth-life/habits-domain/catalogue/Category.ts"
import { GroupFields } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Group } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import * as Editor from "./editor/draft.ts"
import * as GroupEditor from "./editor/group.ts"

const categoryForm = Form.make({ name: CategoryNameInput })

const CategoryDraft = Schema.Struct({ name: Form.Text, hue: Hue })

type CategoryDraft = typeof CategoryDraft.Type

export const Model = Schema.Struct({
  draft: Schema.Option(Editor.Draft),
  category: Schema.Option(CategoryDraft),
  group: Schema.Option(GroupEditor.GroupDraft),
  choosingGroup: Schema.Boolean,
  reward: Schema.Option(RewardDraft)
})

export type Model = typeof Model.Type

export const initial: Model = {
  draft: Option.none(),
  category: Option.none(),
  group: Option.none(),
  choosingGroup: false,
  reward: Option.none()
}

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
  CategoryAdded: { id: CategoryId, hue: Hue },
  StartedGroup: { habitId: Schema.NullOr(HabitId) },
  OpenedGroup: { id: GroupId },
  GotGroup: { message: GroupEditor.Message },
  SavedGroup: {},
  RemovedGroup: {},
  CancelledGroup: {},
  ChoosingGroup: { open: Schema.Boolean },
  JoinedGroup: { id: GroupId },
  LeftGroup: {},
  SettingUpReward: {},
  EditingReward: { draft: RewardDraft },
  ChangedRewardAmount: { value: Schema.String },
  LeftRewardAmount: {},
  SavedReward: { habitId: HabitId },
  CancelledReward: {},
  StoppedReward: { rewardId: RewardId }
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  CreateHabit: { config: HabitConfig },
  UpdateHabit: { habitId: HabitId, patch: HabitPatch },
  ArchiveHabit: { habitId: HabitId },
  LogToday: { habitId: HabitId },
  CreateCategory: { fields: CategoryFields },
  SaveGroup: { groupId: Schema.NullOr(GroupId), fields: GroupFields },
  RemoveGroup: { groupId: GroupId },
  StartReward: { habitId: HabitId, amount: Cents },
  ChangeReward: { rewardId: RewardId, amount: Cents },
  StopReward: { rewardId: RewardId }
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Context = {
  readonly habits: ReadonlyArray<Habit>
  readonly categories: ReadonlyArray<Category>
  readonly groups: ReadonlyArray<Group>
  readonly today: Day
}

const opened = (model: Model, context: Context, id: HabitId): Model => ({
  ...model,
  choosingGroup: false,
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

const editingHabit = (model: Model): Option.Option<HabitId> =>
  Option.flatMap(model.draft, (draft) => Option.fromNullishOr(draft.habitId))

const savedGroup = (model: Model): Return =>
  Option.match(model.group, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = GroupEditor.check(draft)

      return Option.match(checked.fields, {
        onNone: () => ({ model: { ...model, group: Option.some(checked.draft) } }),
        onSome: (fields) => ({
          model: { ...model, group: Option.none() },
          outMessage: OutMessage.SaveGroup({ groupId: draft.groupId, fields })
        })
      })
    }
  })

const removedGroup = (model: Model): Return => {
  const closed = { ...model, group: Option.none() }

  return Option.match(
    Option.flatMap(model.group, (draft) => Option.fromNullishOr(draft.groupId)),
    {
      onNone: () => ({ model: closed }),
      onSome: (groupId) => ({ model: closed, outMessage: OutMessage.RemoveGroup({ groupId }) })
    }
  )
}

const findGroup = (context: Context, matches: (group: Group) => boolean) =>
  Option.fromNullishOr(context.groups.find(matches))

const joined = (model: Model, context: Context, id: GroupId): Return => {
  const closed = { ...model, choosingGroup: false }
  const joining = Option.all({ habitId: editingHabit(model), group: findGroup(context, (group) => group.id === id) })

  return Option.match(joining, {
    onNone: () => ({ model: closed }),
    onSome: ({ habitId, group }) => ({
      model: closed,
      outMessage: OutMessage.SaveGroup({
        groupId: group.id,
        fields: { name: group.name, habitIds: [...group.habitIds, habitId], restDays: group.restDays }
      })
    })
  })
}

const leaving = (group: Group, habitId: HabitId): OutMessage => {
  const rest = group.habitIds.filter((id) => id !== habitId)

  if (rest.length < 2) return OutMessage.RemoveGroup({ groupId: group.id })

  return OutMessage.SaveGroup({
    groupId: group.id,
    fields: { name: group.name, habitIds: rest, restDays: group.restDays }
  })
}

const left = (model: Model, context: Context): Return => {
  const found = Option.flatMap(editingHabit(model), (habitId) =>
    Option.map(
      findGroup(context, (group) => group.habitIds.includes(habitId)),
      (group) => leaving(group, habitId)
    )
  )

  return Option.match(found, {
    onNone: () => ({ model }),
    onSome: (outMessage) => ({ model, outMessage })
  })
}

const openedGroup = (model: Model, context: Context, id: GroupId): Model => ({
  ...model,
  group: Option.map(
    findGroup(context, (group) => group.id === id),
    GroupEditor.fromGroup
  )
})

const savedReward = (model: Model, habitId: HabitId): Return =>
  Option.match(model.reward, {
    onNone: () => ({ model }),
    onSome: (draft) => {
      const checked = rewardForm.submit(draft)

      return Option.match(checked.values, {
        onNone: () => ({ model: { ...model, reward: Option.some(checked.draft) } }),
        onSome: ({ amount }) => ({
          model: { ...model, reward: Option.none() },
          outMessage:
            draft.rewardId === null
              ? OutMessage.StartReward({ habitId, amount })
              : OutMessage.ChangeReward({ rewardId: draft.rewardId, amount })
        })
      })
    }
  })

export const update = (model: Model, message: Message, context: Context): Return =>
  Message.match<Return>(message, {
    SettingUpReward: () => ({ model: { ...model, reward: Option.some(newDraft) } }),
    EditingReward: ({ draft }) => ({ model: { ...model, reward: Option.some(draft) } }),
    ChangedRewardAmount: ({ value }) => ({
      model: { ...model, reward: Option.map(model.reward, (draft) => rewardForm.edit(draft, "amount", value)) }
    }),
    LeftRewardAmount: () => ({
      model: { ...model, reward: Option.map(model.reward, (draft) => rewardForm.leave(draft, "amount")) }
    }),
    SavedReward: ({ habitId }) => savedReward(model, habitId),
    CancelledReward: () => ({ model: { ...model, reward: Option.none() } }),
    StoppedReward: ({ rewardId }) => ({
      model: { ...model, reward: Option.none() },
      outMessage: OutMessage.StopReward({ rewardId })
    }),
    OpenedHabit: ({ id }) => ({ model: { ...opened(model, context, id), reward: Option.none() } }),
    StartedNew: () => ({
      model: { ...model, choosingGroup: false, draft: Option.some(Editor.blank(context.categories, context.today)) }
    }),
    Cancelled: () => ({ model: { ...model, draft: Option.none(), choosingGroup: false, reward: Option.none() } }),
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
    }),
    StartedGroup: ({ habitId }) => ({
      model: { ...model, choosingGroup: false, group: Option.some(GroupEditor.blank(habitId)) }
    }),
    OpenedGroup: ({ id }) => ({ model: openedGroup(model, context, id) }),
    GotGroup: ({ message: child }) => ({
      model: { ...model, group: Option.map(model.group, (draft) => GroupEditor.update(draft, child)) }
    }),
    SavedGroup: () => savedGroup(model),
    RemovedGroup: () => removedGroup(model),
    CancelledGroup: () => ({ model: { ...model, group: Option.none() } }),
    ChoosingGroup: ({ open }) => ({ model: { ...model, choosingGroup: open } }),
    JoinedGroup: ({ id }) => joined(model, context, id),
    LeftGroup: () => left(model, context)
  })
