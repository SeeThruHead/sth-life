import { Schema, SchemaTransformation } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { GroupId, HabitId } from "../../kernel/Ids.ts"
import { RestDays } from "./Habit.ts"
import { Name } from "./Name.ts"

export const GroupName = Name.pipe(Schema.brand("GroupName"))

export type GroupName = typeof GroupName.Type

export const GroupNameInput = Schema.Trim.pipe(Schema.decodeTo(GroupName))

export const GroupMembers = Schema.Array(HabitId).check(
  Schema.isMinLength(2, { message: "Choose at least two habits" }),
  Schema.makeFilter((ids) => new Set(ids).size === ids.length, { message: "Choose each habit once" })
)

export const GroupMembersInput = Schema.String.pipe(
  Schema.decodeTo(
    GroupMembers,
    SchemaTransformation.transform({
      decode: (text: string): ReadonlyArray<string> => (text === "" ? [] : text.split(",")),
      encode: (ids: ReadonlyArray<string>) => ids.join(",")
    })
  )
)

export const GroupFields = Schema.Struct({ name: GroupName, habitIds: GroupMembers, restDays: RestDays })

export type GroupFields = typeof GroupFields.Type

export const Group = Schema.Struct({ id: GroupId, ...GroupFields.fields, startsOn: Day })

export type Group = typeof Group.Type

export class GroupNotFound extends Schema.TaggedError<GroupNotFound, { readonly brand: unique symbol }>()(
  "GroupNotFound",
  { groupId: GroupId }
) {
  override get message() {
    return "That group doesn't exist or was removed"
  }
}

export class HabitInAnotherGroup extends Schema.TaggedError<HabitInAnotherGroup, { readonly brand: unique symbol }>()(
  "HabitInAnotherGroup",
  { habitId: HabitId, groupId: GroupId }
) {
  override get message() {
    return "That habit is already in another group; take it out of that group first"
  }
}

export const clashes = (
  groups: ReadonlyArray<Group>,
  saving: { readonly id: GroupId; readonly habitIds: ReadonlyArray<HabitId> }
) =>
  groups
    .filter((group) => group.id !== saving.id)
    .flatMap((group) =>
      group.habitIds
        .filter((habitId) => saving.habitIds.includes(habitId))
        .map((habitId) => ({ habitId, groupId: group.id }))
    )
