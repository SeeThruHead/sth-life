import * as History from "./History.ts"
import { judge } from "./Judgement.ts"
import type { Judgement } from "./Judgement.ts"
import { weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"
import * as Plan from "./Plan.ts"
import { isMet, spaced } from "./Rules.ts"
import type { GroupShape, Rules } from "./Rules.ts"
import * as Score from "./Score.ts"
import * as Streak from "./Streak.ts"
import * as Week from "./Week.ts"

export type Summary = {
  readonly today: Judgement
  readonly count: number
  readonly streak: number
  readonly doneThisWeek: number
  readonly values: ReadonlyArray<Score.Score>
  readonly dailyCounts: ReadonlyArray<number>
}

export const of = (rules: Rules, history: History.History): Summary => {
  const days = History.days(history)

  return {
    today: judge(rules, history, history.today),
    count: History.countOn(history, rules.id, history.today),
    streak: Streak.of(rules, history),
    doneThisWeek: Week.doneThisWeek(rules, history),
    values: Score.series(rules, history, days),
    dailyCounts: days.map((day) => History.countOn(history, rules.id, day))
  }
}

const due = new Set<Judgement["_tag"]>(["Done", "Partial", "Missed", "MakeUp"])

export const isDue = (summary: Summary): boolean => due.has(summary.today._tag)

const done = new Set<Judgement["_tag"]>(["Done", "Extra"])

export const isDoneToday = (summary: Summary): boolean => done.has(summary.today._tag)

export const isAskedToday = (summary: Summary): boolean => summary.today._tag !== "Off"

export type Standing = {
  readonly habits: ReadonlyArray<Rules>
  readonly groups: ReadonlyArray<GroupShape>
  readonly today: Day
  readonly rows: ReadonlyArray<History.HabitDay>
  readonly deferrals: ReadonlyArray<History.DeferredDay>
}

export type DeferBlock = "Avoided" | "AlreadyDeferred" | "Done" | "NotDue" | "NoDayLeft"

const isDeferredToday = (week: Standing, habitId: HabitId): boolean =>
  week.deferrals.some((each) => each.habitId === habitId && each.day === week.today)

export const deferBlock = (week: Standing, habitId: HabitId): DeferBlock | null => {
  const rules = spaced(week.habits, week.groups).find((habit) => habit.id === habitId)
  if (rules === undefined) return "NotDue"
  if (rules.kind === "avoid") return "Avoided"
  if (isDeferredToday(week, habitId)) return "AlreadyDeferred"
  const history = History.make({ today: week.today, from: week.today, rows: week.rows, deferrals: week.deferrals })
  if (isMet(rules, History.countOn(history, habitId, week.today))) return "Done"
  const deferred = History.deferredDays(history)
  if (!Plan.assigned(rules, weekStart(week.today), deferred).includes(week.today)) return "NotDue"

  return Plan.canDefer(rules, week.today, deferred) ? null : "NoDayLeft"
}

export const canDeferToday = (week: Standing, habitId: HabitId): boolean => deferBlock(week, habitId) === null
