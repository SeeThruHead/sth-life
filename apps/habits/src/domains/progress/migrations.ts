import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const scoredWeeks = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE progress_scored_weeks (
      user_id TEXT NOT NULL,
      habit_id TEXT NOT NULL,
      week TEXT NOT NULL,
      score REAL NOT NULL,
      scored_at TEXT NOT NULL,
      PRIMARY KEY (user_id, habit_id, week)
    )
  `
})
