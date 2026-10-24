import type { Day } from "@sth-life/kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"

export type Member = {
  readonly id: HabitId
  readonly perWeek: number
  readonly restDays: number
  readonly trackedSince: Day
}

export type Spacing = {
  readonly id: string
  readonly restDays: number
  readonly startsOn: Day
  readonly members: ReadonlyArray<Member>
}

export type Rules = Member & {
  readonly kind: "do" | "avoid"
  readonly target: number
  readonly makeUp: boolean
  readonly spacing?: Spacing
}

export type GroupShape = {
  readonly id: string
  readonly habitIds: ReadonlyArray<HabitId>
  readonly restDays: number
  readonly startsOn: Day
}

const spacingFor = (habits: ReadonlyArray<Rules>, group: GroupShape): Spacing => ({
  id: group.id,
  restDays: group.restDays,
  startsOn: group.startsOn,
  members: habits.filter((habit) => habit.kind === "do" && group.habitIds.includes(habit.id))
})

export const spaced = <R extends Rules>(
  habits: ReadonlyArray<R>,
  groups: ReadonlyArray<GroupShape>
): ReadonlyArray<R> =>
  habits.map((habit) => {
    const group = groups.find((each) => each.habitIds.includes(habit.id))
    if (group === undefined) return habit
    const spacing = spacingFor(habits, group)

    return spacing.members.length < 2 ? habit : { ...habit, spacing }
  })

export const isTracked = (rules: Rules, day: Day): boolean => day >= rules.trackedSince

export const isMet = (rules: Rules, count: number): boolean => rules.kind === "do" && count >= rules.target
