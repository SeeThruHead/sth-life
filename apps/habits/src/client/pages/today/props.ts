import { Option } from "effect"
import { counted } from "../../lib/wording.ts"
import { actionsFor, labelOf } from "../../lib/rowActions.ts"
import type { RowState } from "../../lib/rowActions.ts"
import { keepsStreak } from "@sth-life/habits-domain/catalogue/Habit.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { longDate, weekdayOf } from "../../lib/derive.ts"
import { progressFor } from "../../lib/progress.ts"
import type { HabitProgress } from "../../lib/progress.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { Data } from "../../app/model.ts"
import type { Props, Row, RowKind, RowMenu } from "./TodayPage.ts"
import { isToday, openMenu, shown } from "./update.ts"
import type { Bounds, Model } from "./update.ts"

const rowKind = (habit: Habit): RowKind => {
  if (habit.kind === "avoid") return "avoid"

  if (habit.measure === "health") return "measured"

  if (habit.measure === "count") return "count"

  return "check"
}

const days = (count: number) => counted(count, "day")

const avoidNote = (progress: HabitProgress): string => {
  if (progress.count > 0) return "Hold to take it back"

  return `${days(progress.streak)} avoided`
}

const thisWeek = (habit: Habit, progress: HabitProgress) => `${progress.doneThisWeek} of ${habit.perWeek} this week`

const noteFor = (habit: Habit, progress: HabitProgress): string => {
  if (!progress.tracked) return "Before tracking began · logging starts it here"

  if (habit.kind === "avoid") return avoidNote(progress)

  if (progress.deferred) return "Moved to another day this week · hold to take it back"

  if (progress.makeUpFor !== null) return `Make up ${weekdayOf(progress.makeUpFor)} · ${thisWeek(habit, progress)}`

  if (habit.perWeek < 7) return thisWeek(habit, progress)

  if (habit.measure === "health") return "From Apple Health"

  return keepsStreak(habit) && progress.streak > 1 ? `${progress.streak} days in a row` : ""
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
          due: today.due,
          deferred: today.deferred
        }
      ]
    })
}

const stateOf = (row: Row, isOnToday: boolean): RowState => ({
  avoid: row.kind === "avoid",
  count: row.kind === "count",
  done: row.done,
  deferred: row.deferred,
  value: row.value,
  isToday: isOnToday
})

const menuOf = (row: Row, isOnToday: boolean): RowMenu => {
  const state = stateOf(row, isOnToday)

  return {
    id: row.id,
    title: row.name,
    subtitle: row.note,
    actions: actionsFor(state).map((action) => ({ action, label: labelOf(action, state) }))
  }
}

export const propsFrom = (data: Data, ui: Model, wide = false): Props => {
  const bounds = boundsOf(data)
  const day = shown(ui, bounds)
  const shownRows = rows(data, day)
  const onToday = isToday(ui, bounds)

  return {
    ui,
    look: data.profile.profile.preferences.appearance.look,
    weekday: weekdayOf(day),
    date: longDate(day),
    isToday: onToday,
    canGoBack: day !== bounds.from,
    wide,
    rows: shownRows,
    menu: Option.flatMap(openMenu(ui), (id) => Option.fromUndefinedOr(shownRows.find((row) => row.id === id))).pipe(
      Option.map((row) => menuOf(row, onToday))
    )
  }
}
