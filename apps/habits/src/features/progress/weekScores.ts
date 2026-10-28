import { Config, Cron, Effect, Layer, Option, Schedule } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { personOf } from "@sth-life/framework/Internal.ts"
import { Publisher } from "@sth-life/framework/Publisher.ts"
import { transaction } from "@sth-life/framework/Handler.ts"
import { HabitWeekScored } from "@sth-life/habits-contract/Events.ts"
import { addDays } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import * as History from "../../domains/progress/History.ts"
import { Progress } from "../../domains/progress/Progress.ts"
import { spaced } from "../../domains/progress/Rules.ts"
import type { Rules } from "../../domains/progress/Rules.ts"
import { lastClosedWeek, scoredHabits } from "../../domains/progress/WeekScore.ts"
import { Settings } from "../../domains/settings/Settings.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"

type Named = Rules & { readonly name: string }

const publishOnce = Effect.fnUntraced(function* (
  person: string,
  userId: UserId,
  habit: Named,
  week: Day,
  score: number
) {
  const progress = yield* Progress
  const publisher = yield* Publisher

  yield* transaction(
    Effect.gen(function* () {
      if (!(yield* progress.firstScore(userId, habit.id, week, score))) return
      yield* publisher.publish(HabitWeekScored, {
        person: personOf("habits", person),
        habitId: habit.id,
        habitName: habit.name,
        week,
        score
      })
    })
  )
})

export const scoreWeekFor = Effect.fn("WeekScores.scoreFor")(function* (userId: UserId) {
  const resolver = yield* ActorResolver
  const subject = yield* resolver.subjectOf(userId)
  if (Option.isNone(subject)) return
  const identity = yield* Identity
  const catalogue = yield* Catalogue
  const tracking = yield* Tracking
  const today = yield* identity.today(userId)
  const week = lastClosedWeek(today)
  const to = addDays(week, 6)
  const habits = spaced(
    yield* catalogue.listHabits(userId, { includeArchived: false }),
    yield* catalogue.listGroups(userId)
  ).filter((habit) => habit.trackedSince <= to)
  const history = History.make({
    today,
    from: week,
    rows: yield* tracking.dayCounts(userId, { from: week, to }),
    deferrals: yield* tracking.deferredDays(userId, { from: week, to })
  })

  yield* Effect.forEach(
    scoredHabits(habits, history, week),
    ({ habit, score }) => publishOnce(subject.value, userId, habit, week, score),
    { discard: true }
  )
})

export const scoreEveryone = Effect.gen(function* () {
  const settings = yield* Settings

  yield* Effect.forEach(yield* settings.everyone, (person) => scoreWeekFor(person.userId), { discard: true })
}).pipe(Effect.withSpan("ScheduledWeekScores"))

export const WeekScoreSchedule = Config.String("WEEK_SCORES").pipe(Config.withDefault("5 * * * *"))

export const scheduledWeekScores = Layer.effectDiscard(
  Effect.gen(function* () {
    const expression = yield* WeekScoreSchedule
    const cron = yield* Effect.fromResult(Cron.parse(expression))

    yield* scoreEveryone.pipe(Effect.repeat(Schedule.cron(cron)), Effect.forkScoped)
  }).pipe(Effect.orDie)
)
