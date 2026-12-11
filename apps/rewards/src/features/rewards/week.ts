import { Effect, Schema } from "effect"
import * as Workflow from "@sth-life/framework/Workflow.ts"
import { WeekScore, isPerfect } from "@sth-life/habits-contract/Events.ts"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Held, Settled, heldNote, nothingHeld, scoreKey } from "../../domains/rewards/Week.ts"
import { Peers } from "./peers.ts"

export const WeekInput = Schema.Struct({
  rewardId: RewardId,
  person: Schema.String,
  habitId: Schema.String,
  week: Day,
  amount: Cents
})

export type WeekInput = typeof WeekInput.Type

export const rewardWeek = Workflow.make(
  "RewardWeek",
  WeekInput,
  Effect.fnUntraced(function* (input: WeekInput, steps: Workflow.Steps) {
    const peers = yield* Peers

    const held = yield* steps.step(
      "hold",
      Held,
      peers.hold({ person: input.person, holdId: steps.runId, amount: input.amount }).pipe(
        Effect.map((answer): Held => ({ amount: answer.held, wishName: answer.wishName, note: heldNote(answer) })),
        Effect.catchTag("Refused", (refused) => Effect.succeed(nothingHeld(refused.reason)))
      )
    )

    if (held.amount === 0) return
    const score = yield* steps.waitFor("score", scoreKey(input.person, input.habitId, input.week), WeekScore)
    yield* steps.step(
      "settle",
      Settled,
      peers.settle({ person: input.person, holdId: steps.runId, perfect: isPerfect(score) })
    )
  })
)
