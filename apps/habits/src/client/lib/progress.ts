import type { Day } from "@sth-life/kernel/Day.ts"
import * as History from "@sth-life/habits-domain/progress/History.ts"
import type { DeferredDay, HabitDay } from "@sth-life/habits-domain/progress/History.ts"
import { spaced } from "@sth-life/habits-domain/progress/Rules.ts"
import type { GroupShape, Rules } from "@sth-life/habits-domain/progress/Rules.ts"
import * as Score from "@sth-life/habits-domain/progress/Score.ts"
import * as Summary from "@sth-life/habits-domain/progress/Summary.ts"
import * as Week from "@sth-life/habits-domain/progress/Week.ts"
import type { HabitId } from "@sth-life/habits-domain/Ids.ts"

export type DayScore = Score.Score

export type Counts = {
  readonly today: Day
  readonly from: Day
  readonly counts: ReadonlyArray<HabitDay>
  readonly deferred?: ReadonlyArray<DeferredDay>
}

export type HabitProgress = {
  readonly done: boolean
  readonly due: boolean
  readonly asked: boolean
  readonly tracked: boolean
  readonly makeUpFor: Day | null
  readonly deferred: boolean
  readonly canDefer: boolean
  readonly count: number
  readonly streak: number
  readonly doneThisWeek: number
  readonly values: ReadonlyArray<DayScore>
  readonly dailyCounts: ReadonlyArray<number>
}

export const historyOf = (counts: Counts): History.History =>
  History.make({ today: counts.today, from: counts.from, rows: counts.counts, deferrals: counts.deferred ?? [] })

export const days = History.days

export const elapsedInWeek = Week.elapsed

export const of = (rules: Rules, history: History.History): HabitProgress => {
  const summary = Summary.of(rules, history)

  return {
    done: Summary.isDoneToday(summary),
    due: Summary.isDue(summary),
    asked: Summary.isAskedToday(summary),
    tracked: summary.today._tag !== "Untracked",
    makeUpFor: summary.today._tag === "MakeUp" ? summary.today.for : null,
    deferred: summary.today._tag === "Deferred",
    canDefer: false,
    count: summary.count,
    streak: summary.streak,
    doneThisWeek: summary.doneThisWeek,
    values: summary.values,
    dailyCounts: summary.dailyCounts
  }
}

export const combined = Score.combine

export const windowScore = Score.window

export const recentDays = Score.recentDays

export const previousWindowScore = Score.previousWindow

export const weeklyScores = Score.weekly

export const trackedDays = Score.trackedDays

export const fullDays = Score.fullDays

export const scoreText = (score: number | null): string => (score === null ? "–" : String(score))

export type Scheduling = { readonly habits: ReadonlyArray<Rules>; readonly groups: ReadonlyArray<GroupShape> }

const standingOf = (counts: Counts, scheduling: Scheduling): Summary.Standing => ({
  habits: scheduling.habits,
  groups: scheduling.groups,
  today: counts.today,
  rows: counts.counts,
  deferrals: counts.deferred ?? []
})

export const deferringFor = (counts: Counts, scheduling: Scheduling, habitId: HabitId): Summary.Deferring =>
  Summary.deferring(standingOf(counts, scheduling), habitId)

export const progressFor = (counts: Counts, scheduling: Scheduling): ((rules: Rules) => HabitProgress) => {
  const history = historyOf(counts)
  const withGroups = new Map(spaced(scheduling.habits, scheduling.groups).map((habit) => [habit.id, habit]))
  const standing = standingOf(counts, scheduling)

  return (rules) => ({
    ...of(withGroups.get(rules.id) ?? rules, history),
    canDefer: Summary.canDeferToday(standing, rules.id)
  })
}
