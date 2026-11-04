import { Context, Effect, Layer } from "effect"
import { SqlClient } from "effect/sql"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import type { HabitId } from "@sth-life/habits-domain/Ids.ts"

export type Scored = {
  readonly userId: UserId
  readonly habitId: HabitId
  readonly week: Day
  readonly score: number
  readonly at: string
}

export class ProgressRepo extends Context.Service<
  ProgressRepo,
  {
    recordScore(scored: Scored): Effect.Effect<boolean>
  }
>()("habits/domains/progress/ProgressRepo") {
  static readonly layer: Layer.Layer<ProgressRepo, never, SqlClient.SqlClient> = Layer.effect(
    ProgressRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const recordScore = Effect.fn("ProgressRepo.recordScore")(function* (scored: Scored) {
        const inserted = yield* sql`
          INSERT INTO progress_scored_weeks (user_id, habit_id, week, score, scored_at)
          VALUES (${scored.userId}, ${scored.habitId}, ${scored.week}, ${scored.score}, ${scored.at})
          ON CONFLICT (user_id, habit_id, week) DO NOTHING
          RETURNING week
        `

        return inserted.length > 0
      }, Effect.orDie)

      return ProgressRepo.of({ recordScore })
    })
  )
}
