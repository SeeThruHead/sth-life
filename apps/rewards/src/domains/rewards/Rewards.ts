import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SecureRandom } from "effect/crypto"
import { WorkflowRepo } from "@sth-life/framework/WorkflowRepo.ts"
import { RewardId, RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import type { Cents, RewardView } from "@sth-life/rewards-contract/Rewards.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { RewardRepo } from "./RewardRepo.ts"
import type { RewardRow, WeekRow } from "./RewardRepo.ts"
import { Held, Settled, firstWeek, nextWeek, runIdOf, weekViewOf } from "./Week.ts"

export type Habit = { readonly habitId: string; readonly habitName: string; readonly amount: Cents }

export type WeekRun = {
  readonly runId: string
  readonly rewardId: RewardId
  readonly person: string
  readonly habitId: string
  readonly week: Day
  readonly amount: Cents
}

const weekRun = (reward: RewardRow, week: Day): WeekRun => ({
  runId: runIdOf(reward.id, week),
  rewardId: reward.id,
  person: reward.person,
  habitId: reward.habit_id,
  week,
  amount: reward.amount
})

const decoded = <A, I>(schema: Schema.Codec<A, I>, json: Option.Option<string>) =>
  Option.match(json, {
    onNone: () => Effect.succeed(null),
    onSome: (text) => Schema.decodeEffect(Schema.fromJsonString(schema))(text).pipe(Effect.orDie)
  })

export class Rewards extends Context.Service<
  Rewards,
  {
    start(person: string, habit: Habit, today: Day): Effect.Effect<{ readonly run: WeekRun }, RewardsRefused>
    stop(person: string, id: RewardId): Effect.Effect<void, RewardsRefused>
    change(person: string, id: RewardId, amount: Cents): Effect.Effect<RewardView, RewardsRefused>
    overview(person: string): Effect.Effect<ReadonlyArray<RewardView>>
    view(id: RewardId): Effect.Effect<RewardView>
    following(person: string, habitId: string, scored: Day): Effect.Effect<ReadonlyArray<WeekRun>>
  }
>()("rewards/domains/rewards/Rewards") {
  static readonly layerNoDeps = Layer.effect(
    Rewards,
    Effect.gen(function* () {
      const repo = yield* RewardRepo
      const runs = yield* WorkflowRepo
      const secure = yield* SecureRandom.SecureRandom
      const now = Effect.map(DateTime.now, DateTime.formatIso)

      const begin = Effect.fnUntraced(function* (reward: RewardRow, week: Day) {
        const run = weekRun(reward, week)
        const added = yield* repo.addWeek(reward.id, week, run.runId)

        return added ? [run] : []
      })

      const start = Effect.fn("Rewards.start")(function* (person: string, habit: Habit, today: Day) {
        const existing = yield* repo.active(person, habit.habitId)

        if (existing.length > 0) return yield* new RewardsRefused({ reason: `${habit.habitName} already has a reward` })

        const reward: RewardRow = {
          id: yield* newId(RewardId).pipe(Effect.provideService(SecureRandom.SecureRandom, secure)),
          person,
          habit_id: habit.habitId,
          habit_name: habit.habitName,
          amount: habit.amount
        }

        yield* repo.insert({ id: reward.id, person, ...habit, at: yield* now })
        const run = weekRun(reward, firstWeek(today))
        yield* repo.addWeek(reward.id, run.week, run.runId)

        return { run }
      })

      const stop = Effect.fn("Rewards.stop")(function* (person: string, id: RewardId) {
        const stoppedAt = yield* now
        const stopped = yield* repo.stop(person, id, stoppedAt)

        if (!stopped) return yield* new RewardsRefused({ reason: "That reward isn't running" })
      })

      const weekOf = Effect.fnUntraced(function* (week: WeekRow) {
        const run = yield* Effect.flatMap(runs.run(week.run_id), Effect.fromOption).pipe(Effect.orDie)
        const holdStep = yield* runs.step(week.run_id, "hold")
        const held = yield* decoded(Held, holdStep)
        const settleStep = yield* runs.step(week.run_id, "settle")
        const settled = yield* decoded(Settled, settleStep)

        return weekViewOf({
          week: week.week,
          status: run.status,
          lastError: run.last_error,
          held,
          settled
        })
      })

      const change = Effect.fn("Rewards.change")(function* (person: string, id: RewardId, amount: Cents) {
        const changed = yield* repo.setAmount(person, id, amount)

        if (!changed) return yield* new RewardsRefused({ reason: "That reward isn't running" })

        return yield* view(id)
      })

      const viewOf = Effect.fnUntraced(function* (reward: RewardRow) {
        const weeks = yield* repo.weeks(reward.id)
        const views = yield* Effect.forEach(weeks, weekOf)

        return {
          id: reward.id,
          habitId: reward.habit_id,
          habitName: reward.habit_name,
          amount: reward.amount,
          weeks: views
        }
      })

      const overview = Effect.fn("Rewards.overview")(function* (person: string) {
        const rows = yield* repo.list(person)

        return yield* Effect.forEach(rows, viewOf)
      })

      const view = Effect.fn("Rewards.view")(function* (id: RewardId) {
        const reward = yield* Effect.flatMap(repo.reward(id), Effect.fromOption).pipe(Effect.orDie)

        return yield* viewOf(reward)
      })

      const following = Effect.fn("Rewards.following")(function* (person: string, habitId: string, scored: Day) {
        const active = yield* repo.active(person, habitId)

        return (yield* Effect.forEach(active, (reward) => begin(reward, nextWeek(scored)))).flat()
      })

      return Rewards.of({ start, stop, change, overview, view, following })
    })
  )

  static readonly layer = Rewards.layerNoDeps.pipe(Layer.provide(RewardRepo.layer), Layer.provide(WorkflowRepo.layer))
}
