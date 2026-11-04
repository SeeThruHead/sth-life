import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Schema } from "effect"
import { Category, CategoryName, CategoryNotFound } from "@sth-life/habits-domain/catalogue/Category.ts"
import {
  Habit,
  HabitKind,
  HabitName,
  HabitNotFound,
  HabitOptions,
  HabitPatch
} from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"
import { Group, GroupFields, GroupNotFound, HabitInAnotherGroup } from "@sth-life/habits-domain/catalogue/Group.ts"
import * as Action from "@sth-life/framework/Action.ts"
import { CategoryId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"

export const Catalogue = Schema.Struct({
  categories: Schema.Array(Category),
  habits: Schema.Array(Habit),
  groups: Schema.Array(Group)
})
export type Catalogue = typeof Catalogue.Type

export const CreateCategory = Action.command("CreateCategory", {
  description: "Create a category that habits live under, such as Fitness, Cleaning or Reading, with a colour.",
  input: { name: CategoryName, hue: Hue },
  success: Category,
  error: Schema.Never
})

export const UpdateCategory = Action.command("UpdateCategory", {
  description: "Rename a category or change its colour.",
  input: { categoryId: CategoryId, name: CategoryName, hue: Hue },
  success: Category,
  error: CategoryNotFound
})

export const CreateHabit = Action.command("CreateHabit", {
  description:
    "Create a habit in a category. kind is do (build it) or avoid (count slips). measure is check (tap once), count (tap up to target with a unit) or health (filled from Apple Health). perWeek 1 to 7: below 7 the habit is asked for on that many days each week, picked at random and spaced by restDays (0 to 3), and only shows on those days. makeUp (default true) lets a missed day be made up later the same week; without it a missed day is a miss. slot is the time of day, weight 1 to 5 counts toward the score, streak keeps a streak. Colour defaults to the category's.",
  input: { categoryId: CategoryId, name: HabitName, kind: HabitKind, ...HabitOptions.fields },
  success: Habit,
  error: CategoryNotFound
})

export const UpdateHabit = Action.command("UpdateHabit", {
  description: "Change any part of a habit. Only the fields given change.",
  input: { habitId: HabitId, ...HabitPatch.fields },
  success: Habit,
  error: Schema.Union([HabitNotFound, CategoryNotFound])
})

export const ArchiveHabit = Action.command("ArchiveHabit", {
  description: "Archive a habit. Its history is kept but it no longer shows up.",
  input: { habitId: HabitId },
  success: Schema.Void,
  error: HabitNotFound
})

export const ListHabits = Action.query("ListHabits", {
  description:
    "List categories, habits and the groups that schedule habits together. Archived habits are left out unless includeArchived is true.",
  input: { includeArchived: Schema.optionalKey(Schema.Boolean) },
  success: Catalogue,
  error: Schema.Never
})

export const SaveGroup = Action.command("SaveGroup", {
  description:
    "Schedule habits together. Each habit keeps its own schedule (perWeek, restDays); the group adds that no two of its habits land on the same day, with at least restDays (0 to 3) days between any two of them, also across weeks. A habit belongs to at most one group. Give groupId to change a group (name, habits, restDays); leave it out to make one. The spacing applies from the week the group was made, so earlier weeks keep their plan.",
  input: { groupId: Schema.optionalKey(GroupId), ...GroupFields.fields },
  success: Group,
  error: Schema.Union([GroupNotFound, HabitNotFound, HabitInAnotherGroup])
})

export const RemoveGroup = Action.command("RemoveGroup", {
  description: "Stop scheduling a group's habits together. Each keeps its own schedule.",
  input: { groupId: GroupId },
  success: Schema.Void,
  error: GroupNotFound
})

export const HabitsApi = RpcGroup.make(
  CreateCategory.rpc,
  UpdateCategory.rpc,
  CreateHabit.rpc,
  UpdateHabit.rpc,
  ArchiveHabit.rpc,
  ListHabits.rpc,
  SaveGroup.rpc,
  RemoveGroup.rpc
)

export const HabitsTools = Toolkit.make(
  CreateCategory.tool,
  UpdateCategory.tool,
  CreateHabit.tool,
  UpdateHabit.tool,
  ArchiveHabit.tool,
  ListHabits.tool,
  SaveGroup.tool,
  RemoveGroup.tool
)
