import { Effect } from "effect"
import { on, subscribe } from "@sth-life/framework/Subscriptions.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { HabitWeekScored, WeekScore, publisher } from "@sth-life/habits-contract/Events.ts"
import { Rewards } from "../../domains/rewards/Rewards.ts"
import { scoreKey } from "../../domains/rewards/Week.ts"
import { inputOf } from "./handlers.ts"
import { rewardWeek } from "./week.ts"

export const scored = Effect.fn("Rewards.scored")(function* (event: typeof HabitWeekScored.payload.Type) {
  const workflows = yield* Workflows
  const rewards = yield* Rewards
  yield* workflows.deliver(scoreKey(event.person, event.habitId, event.week), WeekScore, event.score)
  const following = yield* rewards.following(event.person, event.habitId, event.week)
  yield* Effect.forEach(following, (run) => workflows.begin(rewardWeek, run.runId, inputOf(run)), { discard: true })
})

export const scores = subscribe(publisher, [on(HabitWeekScored, scored)])
