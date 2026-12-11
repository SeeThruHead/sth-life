import type { Html, HtmlBuilder } from "foldkit/html"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Chips } from "../../../components/controls/Chips.ts"
import { Field, FieldError, FieldLine, FieldNote } from "@sth-life/framework/client/components/controls/Field.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { Stepper } from "@sth-life/framework/client/components/controls/Stepper.ts"
import { Swatches } from "../../../components/controls/Swatches.ts"
import { TextControl, TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { TextInput } from "@sth-life/framework/client/components/controls/TextInput.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { Slot } from "@sth-life/habits-domain/catalogue/Habit.ts"
import type { Category } from "@sth-life/habits-domain/catalogue/Category.ts"
import { hueVar, hues } from "../../../theme/hues.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { HabitListRow } from "../../../components/habits/HabitListRow.ts"
import { RowName, RowNote, RowText } from "../../../components/habits/TapRow.ts"
import type { GroupId } from "@sth-life/habits-domain/Ids.ts"
import { slotLabels } from "../../../lib/wording.ts"
import type { GroupChoice, GroupSlot } from "../habit.ts"
import { Message } from "./draft.ts"
import type { Draft } from "./draft.ts"

export type HabitEditorProps<M> = {
  readonly look: Look
  readonly draft: Draft
  readonly categories: ReadonlyArray<Category>
  readonly group: GroupSlot
  readonly toMessage: (message: Message) => M
  readonly onSave: M
  readonly onCancel: M
  readonly onArchive: M
  readonly onLog: M
  readonly onNewCategory: M
  readonly groupActions: GroupActions<M>
  readonly more?: ReadonlyArray<Html>
}

export type GroupActions<M> = {
  readonly onChoose: (open: boolean) => M
  readonly onJoin: (id: GroupId) => M
  readonly onNew: M
  readonly onEdit: (id: GroupId) => M
  readonly onLeave: M
}

const choiceRow = <M>(h: HtmlBuilder<M>, choice: GroupChoice, onPress: M, first: boolean): Html =>
  HabitListRow(h, {
    first,
    onOpen: onPress,
    children: [RowText(h, { children: [RowName(h, { text: choice.name }), RowNote(h, { text: choice.note })] })]
  })

const choosing = <M>(
  h: HtmlBuilder<M>,
  props: HabitEditorProps<M>,
  groups: ReadonlyArray<GroupChoice>
): ReadonlyArray<Html> => [
  FieldNote(h, { text: "Pick a group, or start a new one with this habit." }),
  Card(h, {
    look: props.look,
    children: [
      ...groups.map((choice, index) => choiceRow(h, choice, props.groupActions.onJoin(choice.id), index === 0)),
      HabitListRow(h, {
        first: groups.length === 0,
        onOpen: props.groupActions.onNew,
        children: [
          RowText(h, {
            children: [RowName(h, { text: "New group" }), RowNote(h, { text: "Name it and pick its habits" })]
          })
        ]
      })
    ]
  }),
  Stack(h, {
    direction: "row",
    children: [Button(h, { label: "Not now", onPress: props.groupActions.onChoose(false), tone: "quiet" })]
  })
]

const groupBody = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): ReadonlyArray<Html> => {
  const slot = props.group
  const actions = props.groupActions

  if (slot._tag === "Avoid") return []

  if (slot._tag === "Unsaved")
    return [
      FieldNote(h, { text: "Add the habit first, then you can group it with habits it shouldn't share a day with." })
    ]

  if (slot._tag === "In")
    return [
      FieldNote(h, { text: slot.text }),
      Stack(h, {
        direction: "row",
        children: [
          Button(h, { label: "Edit group", onPress: actions.onEdit(slot.groupId), tone: "quiet" }),
          Button(h, { label: slot.last ? "Remove group" : "Leave group", onPress: actions.onLeave, tone: "quiet" })
        ]
      })
    ]

  if (slot.choosing) return choosing(h, props, slot.groups)

  return [
    FieldLine(h, {
      text: "Keep it off the same day as other habits",
      control: Button(h, {
        label: slot.groups.length === 0 ? "New group" : "Add to group",
        onPress: slot.groups.length === 0 ? actions.onNew : actions.onChoose(true),
        tone: "quiet"
      })
    })
  ]
}

const groupField = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): ReadonlyArray<Html> => {
  const body = groupBody(h, props)

  return body.length === 0 ? [] : [Field(h, { label: "Group", children: body })]
}

const measureFields = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): ReadonlyArray<Html> => {
  const { draft: habit, toMessage } = props

  if (habit.kind === "avoid") return []
  const step = habit.measure === "health" ? 1000 : 1

  return [
    Field(h, {
      label: "How you log it",
      children: [
        Segmented(h, {
          look: props.look,
          label: "How you log it",
          options: [
            { value: "check", label: "Tap once" },
            { value: "count", label: "Count" },
            { value: "health", label: "Apple Health" }
          ],
          selected: habit.measure,
          onChoose: (measure) => toMessage(Message.ChoseMeasure({ measure }))
        })
      ]
    }),
    ...(habit.measure === "check"
      ? []
      : [
          Field(h, {
            label: "Daily target",
            children: [
              FieldLine(h, {
                text: habit.unit.value === "" ? "Amount" : `${habit.unit.value} a day`,
                control: Stepper(h, {
                  label: "target",
                  value: habit.target.toLocaleString("en-CA"),
                  onLess: toMessage(Message.SteppedTarget({ by: -step })),
                  onMore: toMessage(Message.SteppedTarget({ by: step }))
                })
              }),
              ...TextControl(h, {
                inputLabel: "Unit",
                field: habit.unit,
                placeholder: "Unit, like cups or pages",
                onChange: (unit) => toMessage(Message.ChangedUnit({ unit })),
                onLeave: toMessage(Message.LeftUnit())
              })
            ]
          })
        ]),
    Field(h, {
      label: "How often",
      children: [
        FieldLine(h, {
          text: habit.perWeek === 7 ? "Every day" : "Times a week",
          control: Stepper(h, {
            label: "times a week",
            value: String(habit.perWeek),
            onLess: toMessage(Message.SteppedPerWeek({ by: -1 })),
            onMore: toMessage(Message.SteppedPerWeek({ by: 1 }))
          })
        }),
        FieldLine(h, {
          text: "Rest days between",
          control: Stepper(h, {
            label: "rest days",
            value: String(habit.restDays),
            onLess: toMessage(Message.SteppedRest({ by: -1 })),
            onMore: toMessage(Message.SteppedRest({ by: 1 }))
          })
        }),
        ...(habit.perWeek === 7
          ? []
          : [
              FieldLine(h, {
                text: "Make up a missed day later in the week",
                control: Toggle(h, {
                  label: "Allow make-ups",
                  on: habit.makeUp,
                  onToggle: toMessage(Message.ToggledMakeUp())
                })
              })
            ])
      ]
    }),
    ...groupField(h, props),
    Field(h, {
      label: "Streak",
      children: [
        FieldLine(h, {
          text: "Keep a streak",
          control: Toggle(h, { label: "Keep a streak", on: habit.streak, onToggle: toMessage(Message.ToggledStreak()) })
        })
      ]
    })
  ]
}

export const HabitEditor = <M>(h: HtmlBuilder<M>, props: HabitEditorProps<M>): Html => {
  const { draft: habit, toMessage } = props
  const isNew = habit.habitId === null

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: isNew ? "New habit" : "Edit habit",
        actions: [Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })]
      }),
      TextField(h, {
        label: "Name",
        inputLabel: "Name",
        field: habit.name,
        placeholder: "Read 20 minutes",
        onChange: (name) => toMessage(Message.ChangedName({ name })),
        onLeave: toMessage(Message.LeftName())
      }),
      Field(h, {
        label: "Type",
        children: [
          Segmented(h, {
            look: props.look,
            label: "Type",
            options: [
              { value: "do", label: "Build" },
              { value: "avoid", label: "Avoid" }
            ],
            selected: habit.kind,
            onChoose: (kind) => toMessage(Message.ChoseKind({ kind }))
          })
        ]
      }),
      ...measureFields(h, props),
      Field(h, {
        label: "When",
        children: [
          Segmented(h, {
            look: props.look,
            label: "When",
            options: Slot.literals.map((slot) => ({ value: slot, label: slotLabels[slot] })),
            selected: habit.slot,
            onChoose: (slot) => toMessage(Message.ChoseSlot({ slot }))
          })
        ]
      }),
      Field(h, {
        label: "Category",
        children: [
          ...(props.categories.length === 0
            ? [
                FieldLine(h, {
                  text: "No categories yet",
                  control: Button(h, { label: "New category", onPress: props.onNewCategory, tone: "quiet" })
                })
              ]
            : []),
          Chips(h, {
            label: "Category",
            options: props.categories.map((category) => ({
              value: category.id,
              label: category.name,
              color: hueVar(category.hue)
            })),
            selected: props.categories.find((category) => category.id === habit.categoryId.value)?.id,
            onChoose: (id) =>
              toMessage(
                Message.ChoseCategory({
                  id,
                  hue: props.categories.find((category) => category.id === id)?.hue ?? habit.hue
                })
              )
          }),
          ...Form.errors(habit.categoryId).map((text) => FieldError(h, { text }))
        ]
      }),
      Field(h, {
        label: "Colour",
        children: [
          Swatches(h, {
            label: "Colour",
            options: hues.map(([hue, label]) => ({ value: hue, label, color: hueVar(hue) })),
            selected: habit.hue,
            onChoose: (hue) => toMessage(Message.ChoseHue({ hue }))
          })
        ]
      }),
      Field(h, {
        label: "Tracked since",
        children: [
          TextInput(h, {
            label: "Tracked since",
            type: "date",
            value: habit.trackedSince,
            placeholder: "",
            onChange: (day) => toMessage(Message.ChangedTrackedSince({ day }))
          })
        ]
      }),
      Field(h, {
        label: "Weight in your score",
        children: [
          FieldLine(h, {
            text: habit.weight === 1 ? "Counts once" : `Counts ${habit.weight}×`,
            control: Stepper(h, {
              label: "weight",
              value: String(habit.weight),
              onLess: toMessage(Message.SteppedWeight({ by: -1 })),
              onMore: toMessage(Message.SteppedWeight({ by: 1 }))
            })
          })
        ]
      }),
      ...(props.more ?? []),
      Stack(h, {
        direction: "row",
        spread: true,
        children: [
          ...(isNew ? [] : [Button(h, { label: "Archive", onPress: props.onArchive, tone: "danger" })]),
          ...(isNew || habit.kind === "avoid"
            ? []
            : [Button(h, { label: "Log it today", onPress: props.onLog, tone: "quiet" })]),
          Button(h, { label: isNew ? "Add habit" : "Save", onPress: props.onSave })
        ]
      })
    ]
  })
}
