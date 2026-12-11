import type { Html, HtmlBuilder } from "foldkit/html"
import * as Form from "@sth-life/framework/Form.ts"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Field, FieldError, FieldLine, FieldNote } from "@sth-life/framework/client/components/controls/Field.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Stepper } from "@sth-life/framework/client/components/controls/Stepper.ts"
import { PickList } from "../../../components/habits/PickList.ts"
import type { Catalogue } from "../../../../features/habits/contract.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { hueVar } from "../../../theme/hues.ts"
import { apart, crowded, groupOf, restBetween, summary } from "../habit.ts"
import { Message, members } from "./group.ts"
import type { GroupDraft } from "./group.ts"

export type GroupEditorProps<M> = {
  readonly look: Look
  readonly draft: GroupDraft
  readonly habits: ReadonlyArray<Habit>
  readonly groups: Catalogue["groups"]
  readonly toMessage: (message: Message) => M
  readonly onSave: M
  readonly onRemove: M
  readonly onCancel: M
}

const elsewhere = <M>(props: GroupEditorProps<M>, habit: Habit) => {
  const group = groupOf(habit.id, props.groups)

  if (group === undefined || group.id === props.draft.groupId) return null

  return group.name
}

const pick =
  <M>(props: GroupEditorProps<M>, chosen: ReadonlyArray<string>) =>
  (habit: Habit) => {
    const other = elsewhere(props, habit)

    return {
      value: habit.id,
      label: habit.name,
      note: other === null ? summary(habit) : `Already in ${other}`,
      color: hueVar(habit.hue),
      picked: chosen.includes(habit.id),
      locked: other !== null
    }
  }

export const GroupEditor = <M>(h: HtmlBuilder<M>, props: GroupEditorProps<M>): Html => {
  const { draft, toMessage } = props
  const isNew = draft.groupId === null
  const chosen = members(draft)
  const candidates = props.habits.filter((habit) => habit.kind === "do")
  const picked = chosen.flatMap((id) => candidates.filter((habit) => habit.id === id))

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: isNew ? "New group" : "Edit group",
        subtitle: "Each habit keeps its own schedule. The group keeps them off the same day.",
        actions: [Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })]
      }),
      TextField(h, {
        label: "Name",
        inputLabel: "Group name",
        field: draft.name,
        placeholder: "Workouts",
        onChange: (name) => toMessage(Message.ChangedName({ name })),
        onLeave: toMessage(Message.LeftName())
      }),
      Field(h, {
        label: "Habits",
        children: [
          PickList(h, {
            label: "Habits in this group",
            options: candidates.map(pick(props, chosen)),
            onToggle: (habitId) => toMessage(Message.ToggledHabit({ habitId }))
          }),
          ...Form.errors(draft.habitIds).map((text) => FieldError(h, { text }))
        ]
      }),
      Field(h, {
        label: "Spacing",
        children: [
          FieldLine(h, {
            text: restBetween(draft.restDays),
            control: Stepper(h, {
              label: "rest days between",
              value: String(draft.restDays),
              onLess: toMessage(Message.SteppedRest({ by: -1 })),
              onMore: toMessage(Message.SteppedRest({ by: 1 }))
            })
          }),
          FieldNote(h, { text: apart(picked, draft.restDays) }),
          ...(crowded(picked, draft.restDays)
            ? [FieldNote(h, { text: "That's more than a week can fit, so some weeks will plan fewer of them." })]
            : [])
        ]
      }),
      Stack(h, {
        direction: "row",
        spread: true,
        children: [
          ...(isNew ? [] : [Button(h, { label: "Remove group", onPress: props.onRemove, tone: "danger" })]),
          Button(h, { label: isNew ? "Add group" : "Save", onPress: props.onSave })
        ]
      })
    ]
  })
}
