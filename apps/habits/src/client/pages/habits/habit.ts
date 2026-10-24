import type { Habit } from "../../../domains/catalogue/Habit.ts"
import type { Catalogue } from "../../../features/habits/contract.ts"

const often = (habit: Habit): string => (habit.perWeek === 7 ? "Every day" : `${habit.perWeek}× a week`)

const amount = (habit: Habit): string => {
  if (habit.kind === "avoid") return "Avoid"
  if (habit.measure === "health") return `${habit.target.toLocaleString("en-CA")} ${habit.unit} from Health`
  if (habit.measure === "count") return `${habit.target} ${habit.unit}`

  return ""
}

const rest = (habit: Habit): string => {
  if (habit.restDays === 0) return ""

  return habit.restDays === 1 ? "1 rest day" : `${habit.restDays} rest days`
}

export const summary = (habit: Habit): string =>
  [amount(habit), habit.kind === "avoid" ? "" : often(habit), rest(habit)].filter((part) => part !== "").join(" · ")

const days = (count: number): string => (count === 1 ? "1 rest day" : `${count} rest days`)

export const scheduledWith = (habitId: string, catalogue: Pick<Catalogue, "habits" | "groups">): string | null => {
  const group = catalogue.groups.find((each) => each.habitIds.some((id) => id === habitId))
  if (group === undefined) return null
  const others = catalogue.habits
    .filter((habit) => habit.id !== habitId && group.habitIds.some((id) => id === habit.id))
    .map((habit) => habit.name)
  const spacing =
    group.restDays === 0 ? "never on the same day" : `never on the same day, ${days(group.restDays)} between`

  return `Scheduled with ${others.join(", ")} in ${group.name}: ${spacing}`
}
