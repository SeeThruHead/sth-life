import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { counted } from "../../lib/wording.ts"
import type { Catalogue } from "../../../features/habits/contract.ts"

const often = (habit: Habit): string => (habit.perWeek === 7 ? "Every day" : `${habit.perWeek}× a week`)

const amount = (habit: Habit): string => {
  if (habit.kind === "avoid") return "Avoid"

  if (habit.measure === "health") return `${habit.target.toLocaleString("en-CA")} ${habit.unit} from Health`

  if (habit.measure !== "count") return ""

  if (habit.unit === "") return counted(habit.target, "time")

  return `${habit.target} ${habit.unit}`
}

const rest = (habit: Habit): string => {
  if (habit.restDays === 0) return ""

  return counted(habit.restDays, "rest day")
}

export const summary = (habit: Habit): string =>
  [amount(habit), habit.kind === "avoid" ? "" : often(habit), rest(habit)].filter((part) => part !== "").join(" · ")

const days = (count: number): string => counted(count, "rest day")

type Groups = Pick<Catalogue, "habits" | "groups">

type Group = Catalogue["groups"][number]

export const spacing = (restDays: number): string =>
  restDays === 0 ? "never on the same day" : `never on the same day, minimum ${days(restDays)}`

export const restBetween = (restDays: number): string => (restDays === 0 ? "No rest days" : `Minimum ${days(restDays)}`)

export const groupOf = (habitId: string, groups: ReadonlyArray<Group>): Group | undefined =>
  groups.find((each) => each.habitIds.some((id) => id === habitId))

const namesIn = (ids: ReadonlyArray<string>, habits: ReadonlyArray<Habit>): ReadonlyArray<string> =>
  ids.flatMap((id) => habits.filter((habit) => habit.id === id).map((habit) => habit.name))

export const listed = (names: ReadonlyArray<string>): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`

export const groupHabits = (group: Group, habits: ReadonlyArray<Habit>): string =>
  namesIn(group.habitIds, habits).join(", ")

export const groupNote = (group: Group, habits: ReadonlyArray<Habit>): string =>
  `${groupHabits(group, habits)} · ${spacing(group.restDays)}`

export const scheduledWith = (habitId: string, catalogue: Groups): string | null => {
  const group = groupOf(habitId, catalogue.groups)

  if (group === undefined) return null

  const others = namesIn(
    group.habitIds.filter((id) => id !== habitId),
    catalogue.habits
  )

  return `Scheduled with ${others.join(", ")} in ${group.name}: ${spacing(group.restDays)}`
}

export const apart = (habits: ReadonlyArray<Habit>, restDays: number): string => {
  if (habits.length < 2) return "Pick two or more habits to keep them apart."
  const names = listed(habits.map((habit) => habit.name))

  if (restDays === 0) return `${names} never land on the same day.`

  return `${names} never land on the same day, with at least ${days(restDays)} between them, across weeks too.`
}

export const crowded = (habits: ReadonlyArray<Habit>, restDays: number): boolean => {
  const sessions = habits.reduce((total, habit) => total + habit.perWeek, 0)

  return sessions + restDays * (sessions - 1) > 7
}

export type GroupChoice = {
  readonly id: Group["id"]
  readonly name: string
  readonly note: string
}

export type GroupSlot =
  | { readonly _tag: "Unsaved" }
  | { readonly _tag: "Avoid" }
  | { readonly _tag: "In"; readonly groupId: Group["id"]; readonly text: string; readonly last: boolean }
  | { readonly _tag: "Out"; readonly choosing: boolean; readonly groups: ReadonlyArray<GroupChoice> }

export const groupSlot = (
  draft: { readonly habitId: string | null; readonly kind: Habit["kind"] },
  catalogue: Groups,
  choosing: boolean
): GroupSlot => {
  if (draft.habitId === null) return { _tag: "Unsaved" }

  if (draft.kind === "avoid") return { _tag: "Avoid" }
  const group = groupOf(draft.habitId, catalogue.groups)
  const text = scheduledWith(draft.habitId, catalogue)

  if (group !== undefined && text !== null)
    return { _tag: "In", groupId: group.id, text, last: group.habitIds.length <= 2 }

  return {
    _tag: "Out",
    choosing,
    groups: catalogue.groups.map((each) => ({ id: each.id, name: each.name, note: groupNote(each, catalogue.habits) }))
  }
}
