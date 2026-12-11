import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { GroupMembersInput, GroupNameInput } from "@sth-life/habits-domain/catalogue/Group.ts"
import type { Group, GroupFields } from "@sth-life/habits-domain/catalogue/Group.ts"
import { RestDays } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"

const groupForm = Form.make({ name: GroupNameInput, habitIds: GroupMembersInput })

export const GroupDraft = Schema.Struct({
  groupId: Schema.NullOr(GroupId),
  name: Form.Text,
  habitIds: Form.Text,
  restDays: RestDays
})

export type GroupDraft = typeof GroupDraft.Type

export const blank = (habitId: HabitId | null): GroupDraft => ({
  ...groupForm.blank,
  groupId: null,
  habitIds: Form.filled(habitId ?? ""),
  restDays: RestDays.make(1)
})

export const fromGroup = (group: Group): GroupDraft => ({
  groupId: group.id,
  name: Form.filled(group.name),
  habitIds: Form.filled(group.habitIds.join(",")),
  restDays: group.restDays
})

export const members = (draft: GroupDraft): ReadonlyArray<string> =>
  draft.habitIds.value === "" ? [] : draft.habitIds.value.split(",")

const toggled = (ids: ReadonlyArray<string>, habitId: string): ReadonlyArray<string> =>
  ids.includes(habitId) ? ids.filter((id) => id !== habitId) : [...ids, habitId]

export const check = (
  draft: GroupDraft
): { readonly draft: GroupDraft; readonly fields: Option.Option<GroupFields> } => {
  const checked = groupForm.submit(draft)

  return {
    draft: checked.draft,
    fields: Option.map(checked.values, (values) => ({ ...values, restDays: draft.restDays }))
  }
}

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  LeftName: {},
  ToggledHabit: { habitId: HabitId },
  SteppedRest: { by: Schema.Int }
})

export type Message = typeof Message.Type

const restBetween = (value: number) => RestDays.make(Math.min(3, Math.max(0, value)))

export const update = (draft: GroupDraft, message: Message): GroupDraft =>
  Message.match<GroupDraft>(message, {
    ChangedName: ({ name }) => groupForm.edit(draft, "name", name),
    LeftName: () => groupForm.leave(draft, "name"),
    ToggledHabit: ({ habitId }) => groupForm.edit(draft, "habitIds", toggled(members(draft), habitId).join(",")),
    SteppedRest: ({ by }) => ({ ...draft, restDays: restBetween(draft.restDays + by) })
  })
