import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE rewards_rewards (
      id TEXT PRIMARY KEY,
      person TEXT NOT NULL,
      habit_id TEXT NOT NULL,
      habit_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      stopped_at TEXT
    )
  `
  yield* sql`CREATE UNIQUE INDEX rewards_one_per_habit ON rewards_rewards (person, habit_id) WHERE stopped_at IS NULL`
  yield* sql`
    CREATE TABLE rewards_weeks (
      reward_id TEXT NOT NULL REFERENCES rewards_rewards (id),
      week TEXT NOT NULL,
      run_id TEXT NOT NULL,
      PRIMARY KEY (reward_id, week)
    )
  `
})
