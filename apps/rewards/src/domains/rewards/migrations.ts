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

export const restartFirstDesignRuns = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  const firstDesign = sql`
    SELECT steps.run_id FROM framework_workflow_steps AS steps
    JOIN framework_workflow_runs AS runs ON runs.id = steps.run_id
    WHERE runs.workflow = 'RewardWeek' AND steps.step = 'hold' AND json_type(steps.result, '$.amount') IS NULL
  `

  yield* sql`
    UPDATE framework_workflow_runs
    SET status = 'running', waiting_for = NULL, attempts = 0, last_error = NULL, next_at = '1970-01-01T00:00:00.000Z'
    WHERE id IN (${firstDesign})
  `
  yield* sql`DELETE FROM framework_workflow_steps WHERE run_id IN (${firstDesign})`
})
