import { Context, DateTime, Effect, Layer } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import type { HabitId } from "@sth-life/habits-domain/Ids.ts"
import { ProgressRepo } from "./ProgressRepo.ts"

export class Progress extends Context.Service<
  Progress,
  {
    firstScore(userId: UserId, habitId: HabitId, week: Day, score: number): Effect.Effect<boolean>
  }
>()("habits/domains/progress/Progress") {
  static readonly layer: Layer.Layer<Progress, never, ProgressRepo> = Layer.effect(
    Progress,
    Effect.gen(function* () {
      const repo = yield* ProgressRepo

      const firstScore = Effect.fn("Progress.firstScore")(function* (
        userId: UserId,
        habitId: HabitId,
        week: Day,
        score: number
      ) {
        const now = yield* DateTime.now
        const at = DateTime.formatIso(now)

        return yield* repo.recordScore({ userId, habitId, week, score, at })
      })

      return Progress.of({ firstScore })
    })
  )
}
