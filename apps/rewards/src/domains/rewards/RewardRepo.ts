import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { Day } from "@sth-life/kernel/Day.ts"

export const RewardRow = Schema.Struct({
  id: RewardId,
  person: Schema.String,
  habit_id: Schema.String,
  habit_name: Schema.String,
  amount: Cents
})

export type RewardRow = typeof RewardRow.Type

const WeekRow = Schema.Struct({ week: Day, run_id: Schema.String })

export type WeekRow = typeof WeekRow.Type

export type NewReward = {
  readonly id: RewardId
  readonly person: string
  readonly habitId: string
  readonly habitName: string
  readonly amount: Cents
  readonly at: string
}

const shown = 8

export class RewardRepo extends Context.Service<
  RewardRepo,
  {
    active(person: string, habitId: string): Effect.Effect<ReadonlyArray<RewardRow>>
    list(person: string): Effect.Effect<ReadonlyArray<RewardRow>>
    insert(reward: NewReward): Effect.Effect<void>
    stop(person: string, id: RewardId, at: string): Effect.Effect<boolean>
    setAmount(person: string, id: RewardId, amount: Cents): Effect.Effect<boolean>
    addWeek(rewardId: RewardId, week: Day, runId: string): Effect.Effect<boolean>
    weeks(rewardId: RewardId): Effect.Effect<ReadonlyArray<WeekRow>>
    reward(id: RewardId): Effect.Effect<Option.Option<RewardRow>>
  }
>()("rewards/domains/rewards/RewardRepo") {
  static readonly layer: Layer.Layer<RewardRepo, never, SqlClient.SqlClient> = Layer.effect(
    RewardRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findActive = SqlSchema.findAll({
        Request: Schema.Struct({ person: Schema.String, habitId: Schema.String }),
        Result: RewardRow,
        execute: (key) =>
          sql`SELECT id, person, habit_id, habit_name, amount FROM rewards_rewards
              WHERE person = ${key.person} AND habit_id = ${key.habitId} AND stopped_at IS NULL`
      })

      const findAll = SqlSchema.findAll({
        Request: Schema.String,
        Result: RewardRow,
        execute: (person) =>
          sql`SELECT id, person, habit_id, habit_name, amount FROM rewards_rewards
              WHERE person = ${person} AND stopped_at IS NULL ORDER BY started_at`
      })

      const findOne = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: RewardRow,
        execute: (id) => sql`SELECT id, person, habit_id, habit_name, amount FROM rewards_rewards WHERE id = ${id}`
      })

      const findWeeks = SqlSchema.findAll({
        Request: Schema.String,
        Result: WeekRow,
        execute: (id) =>
          sql`SELECT week, run_id FROM rewards_weeks WHERE reward_id = ${id} ORDER BY week DESC LIMIT ${shown}`
      })

      const active = Effect.fn("RewardRepo.active")(function* (person: string, habitId: string) {
        return yield* findActive({ person, habitId })
      }, Effect.orDie)

      const list = Effect.fn("RewardRepo.list")(function* (person: string) {
        return yield* findAll(person)
      }, Effect.orDie)

      const reward = Effect.fn("RewardRepo.reward")(function* (id: RewardId) {
        return yield* findOne(id)
      }, Effect.orDie)

      const insert = Effect.fn("RewardRepo.insert")(function* (entry: NewReward) {
        yield* sql`
          INSERT INTO rewards_rewards (id, person, habit_id, habit_name, amount, started_at)
          VALUES (${entry.id}, ${entry.person}, ${entry.habitId}, ${entry.habitName}, ${entry.amount}, ${entry.at})
        `
      }, Effect.orDie)

      const stop = Effect.fn("RewardRepo.stop")(function* (person: string, id: RewardId, at: string) {
        const stopped = yield* sql<{ readonly id: string }>`
          UPDATE rewards_rewards SET stopped_at = ${at}
          WHERE id = ${id} AND person = ${person} AND stopped_at IS NULL RETURNING id
        `

        return stopped.length > 0
      }, Effect.orDie)

      const setAmount = Effect.fn("RewardRepo.setAmount")(function* (person: string, id: RewardId, amount: Cents) {
        const changed = yield* sql<{ readonly id: string }>`
          UPDATE rewards_rewards SET amount = ${amount}
          WHERE id = ${id} AND person = ${person} AND stopped_at IS NULL RETURNING id
        `

        return changed.length > 0
      }, Effect.orDie)

      const addWeek = Effect.fn("RewardRepo.addWeek")(function* (rewardId: RewardId, week: Day, runId: string) {
        const added = yield* sql<{ readonly week: string }>`
          INSERT INTO rewards_weeks (reward_id, week, run_id) VALUES (${rewardId}, ${week}, ${runId})
          ON CONFLICT (reward_id, week) DO NOTHING RETURNING week
        `

        return added.length > 0
      }, Effect.orDie)

      const weeks = Effect.fn("RewardRepo.weeks")(function* (rewardId: RewardId) {
        return yield* findWeeks(rewardId)
      }, Effect.orDie)

      return RewardRepo.of({ active, list, insert, stop, setAmount, addWeek, weeks, reward })
    })
  )
}
