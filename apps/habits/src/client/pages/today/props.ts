import { counted } from "../../lib/wording.ts"
import type { Habit } from "../../../domains/catalogue/Habit.ts"
import { longDate, weekdayOf } from "../../lib/derive.ts"
import { progressFor } from "../../lib/progress.ts"
import type { HabitProgress } from "../../lib/progress.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { Data } from "../../app/model.ts"
import type { Props, Row, RowKind } from "./TodayPage.ts"
import { isToday, shown } from "./update.ts"
import type { Bounds, Model } from "./update.ts"

const rowKind = (habit: Habit): RowKind => {
  if (habit.kind === "avoid") return "avoid"
  if (habit.measure === "health") return "measured"
  if (habit.measure === "count") return "count"

  return "check"
}

const days = (count: number) => counted(count, "day")

const avoidNote = (habit: Habit, progress: HabitProgress): string => {
  if (progress.count > 0) return "Hold to take it back"

  return habit.streak ? `${days(progress.streak)} avoided` : "Hold if you slipped"
}

const thisWeek = (habit: Habit, progress: HabitProgress) => `${progress.doneThisWeek} of ${habit.perWeek} this week`

const noteFor = (habit: Habit, progress: HabitProgress): string => {
  if (!progress.tracked) return "Before tracking began · logging starts it here"
  if (habit.kind === "avoid") return avoidNote(habit, progress)
  if (progress.makeUpFor !== null) return `Make up ${weekdayOf(progress.makeUpFor)} · ${thisWeek(habit, progress)}`
  if (habit.perWeek < 7) return thisWeek(habit, progress)
  if (habit.measure === "health") return "From Apple Health"

  return habit.streak && progress.streak > 1 ? `${progress.streak} days in a row` : ""
}

export const boundsOf = (data: Data): Bounds => ({ today: data.counts.today, from: data.counts.from })

export const rows = (data: Data, day: Day = data.counts.today): ReadonlyArray<Row> => {
  const progress = progressFor({ ...data.counts, today: day }, data.catalogue)

  return data.catalogue.habits
    .filter((habit) => !habit.archived)
    .flatMap((habit) => {
      const today = progress(habit)
      if (!today.asked) return []

      return [
        {
          id: habit.id,
          name: habit.name,
          hue: habit.hue,
          kind: rowKind(habit),
          slot: habit.slot,
          value: today.count,
          target: habit.kind === "avoid" ? 0 : habit.target,
          unit: habit.unit,
          note: noteFor(habit, today),
          done: today.done,
          due: today.due
        }
      ]
    })
}

export const propsFrom = (data: Data, ui: Model): Props => {
  const bounds = boundsOf(data)
  const day = shown(ui, bounds)

  return {
    ui,
    look: data.profile.profile.preferences.appearance.look,
    weekday: weekdayOf(day),
    date: longDate(day),
    isToday: isToday(ui, bounds),
    canGoBack: day !== bounds.from,
    rows: rows(data, day)
  }
}
