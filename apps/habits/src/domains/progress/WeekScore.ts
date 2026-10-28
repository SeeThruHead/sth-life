import { addDays, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { History } from "./History.ts"
import type { Rules } from "./Rules.ts"
import * as Score from "./Score.ts"

export const lastClosedWeek = (today: Day): Day => addDays(weekStart(addDays(today, -1)), -7)

export const weekDays = (week: Day): ReadonlyArray<Day> =>
  Array.from({ length: 7 }, (_, offset) => addDays(week, offset))

export const weekScore = (rules: Rules, history: History, week: Day): number | null =>
  Score.mean(Score.series(rules, history, weekDays(week)))

export const scoredHabits = <H extends Rules>(
  habits: ReadonlyArray<H>,
  history: History,
  week: Day
): ReadonlyArray<{ readonly habit: H; readonly score: number }> =>
  habits.flatMap((habit) => {
    const score = weekScore(habit, history, week)

    return score === null ? [] : [{ habit, score }]
  })
