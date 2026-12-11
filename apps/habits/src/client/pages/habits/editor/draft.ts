import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { CategoryChoice } from "@sth-life/habits-domain/catalogue/Category.ts"
import {
  HabitConfig,
  HabitKind,
  HabitNameInput,
  Measure,
  Slot,
  UnitInput,
  configOf
} from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"
import type { Category } from "@sth-life/habits-domain/catalogue/Category.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId, HabitId } from "@sth-life/habits-domain/Ids.ts"

const habitForm = Form.make({ name: HabitNameInput, unit: UnitInput, categoryId: CategoryChoice })

export const Draft = Schema.Struct({
  habitId: Schema.NullOr(HabitId),
  name: Form.Text,
  unit: Form.Text,
  categoryId: Form.Text,
  kind: HabitKind,
  measure: Measure,
  target: Schema.Int,
  perWeek: Schema.Int,
  restDays: Schema.Int,
  slot: Slot,
  weight: Schema.Int,
  streak: Schema.Boolean,
  makeUp: Schema.Boolean,
  hue: Hue,
  trackedSince: Day,
  original: Schema.NullOr(HabitConfig)
})

export type Draft = typeof Draft.Type

export const blank = (categories: ReadonlyArray<Category>, today: Day): Draft => ({
  ...habitForm.blank,
  habitId: null,
  categoryId: Form.filled(categories[0]?.id ?? ""),
  kind: "do",
  measure: "check",
  target: 1,
  perWeek: 7,
  restDays: 0,
  slot: "anytime",
  weight: 1,
  streak: false,
  makeUp: true,
  hue: categories[0]?.hue ?? "sage",
  trackedSince: today,
  original: null
})

export const fromHabit = (habit: Habit): Draft => ({
  ...configOf(habit),
  habitId: habit.id,
  name: Form.filled(habit.name),
  unit: Form.filled(habit.unit),
  categoryId: Form.filled(habit.categoryId),
  original: configOf(habit)
})

export const hasCategory = (draft: Draft): boolean => draft.categoryId.value !== ""

const decodeConfig = Schema.decodeUnknownOption(HabitConfig)

const decodeDay = Schema.decodeUnknownOption(Day)

const counted = (draft: Draft): boolean => draft.measure !== "check"

export const check = (draft: Draft): { readonly draft: Draft; readonly config: Option.Option<HabitConfig> } => {
  const checked = habitForm.submit(counted(draft) ? draft : { ...draft, unit: Form.blank })

  return {
    draft: { ...checked.draft, unit: counted(draft) ? checked.draft.unit : draft.unit },
    config: Option.flatMap(checked.values, (values) =>
      decodeConfig({ ...draft, ...values, target: counted(draft) ? draft.target : 1 })
    )
  }
}

export const Message = defineMessageUnion({
  ChangedName: { name: Schema.String },
  LeftName: {},
  ChangedUnit: { unit: Schema.String },
  LeftUnit: {},
  ChoseKind: { kind: HabitKind },
  ChoseMeasure: { measure: Measure },
  ChoseSlot: { slot: Slot },
  ChoseCategory: { id: CategoryId, hue: Hue },
  ChoseHue: { hue: Hue },
  SteppedTarget: { by: Schema.Int },
  SteppedPerWeek: { by: Schema.Int },
  SteppedRest: { by: Schema.Int },
  SteppedWeight: { by: Schema.Int },
  ToggledStreak: {},
  ToggledMakeUp: {},
  ChangedTrackedSince: { day: Schema.String }
})

export type Message = typeof Message.Type

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const update = (draft: Draft, message: Message): Draft =>
  Message.match<Draft>(message, {
    ChangedName: ({ name }) => habitForm.edit(draft, "name", name),
    LeftName: () => habitForm.leave(draft, "name"),
    ChangedUnit: ({ unit }) => habitForm.edit(draft, "unit", unit),
    LeftUnit: () => habitForm.leave(draft, "unit"),
    ChoseKind: ({ kind }) => ({ ...draft, kind, ...(draft.habitId === null ? { streak: kind === "avoid" } : {}) }),
    ChoseMeasure: ({ measure }) => ({ ...draft, measure }),
    ChoseSlot: ({ slot }) => ({ ...draft, slot }),
    ChoseCategory: ({ id, hue }) => ({ ...habitForm.edit(draft, "categoryId", id), hue }),
    ChoseHue: ({ hue }) => ({ ...draft, hue }),
    SteppedTarget: ({ by }) => ({ ...draft, target: clamp(draft.target + by, 1, 100000) }),
    SteppedPerWeek: ({ by }) => ({ ...draft, perWeek: clamp(draft.perWeek + by, 1, 7) }),
    SteppedRest: ({ by }) => ({ ...draft, restDays: clamp(draft.restDays + by, 0, 3) }),
    SteppedWeight: ({ by }) => ({ ...draft, weight: clamp(draft.weight + by, 1, 5) }),
    ToggledStreak: () => ({ ...draft, streak: !draft.streak }),
    ToggledMakeUp: () => ({ ...draft, makeUp: !draft.makeUp }),
    ChangedTrackedSince: ({ day }) =>
      Option.match(decodeDay(day), { onNone: () => draft, onSome: (trackedSince) => ({ ...draft, trackedSince }) })
  })
