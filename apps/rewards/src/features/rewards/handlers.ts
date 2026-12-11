import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import { isShared } from "@sth-life/framework/Person.ts"
import type { Person } from "@sth-life/framework/Person.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { RewardsApi, RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import type { Cents } from "@sth-life/rewards-contract/Rewards.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Rewards } from "../../domains/rewards/Rewards.ts"
import type { WeekRun } from "../../domains/rewards/Rewards.ts"
import { Peers } from "./peers.ts"
import { rewardWeek } from "./week.ts"

export const notShared = "Rewards need you signed in with Pocket ID in Habits and Wish Farm, so both know it's you."

export const inputOf = (run: WeekRun) => ({
  rewardId: run.rewardId,
  person: run.person,
  habitId: run.habitId,
  week: run.week,
  amount: run.amount
})

const unavailable = Effect.fn("Rewards.unavailable")(function* (person: Person) {
  const peers = yield* Peers

  if (!isShared(person)) return notShared

  if (peers.missing.length > 0) return `Rewards need ${peers.missing.join(" and ")} running alongside them.`

  return null
})

const available = Effect.fnUntraced(function* (person: Person) {
  const reason = yield* unavailable(person)

  if (reason !== null) return yield* new RewardsRefused({ reason })
})

const getOverview = Effect.fn("Rewards.getOverview")(function* (person: Person) {
  return { unavailable: yield* unavailable(person), rewards: yield* (yield* Rewards).overview(person) }
})

const startReward = Effect.fn("Rewards.startReward")(function* (input: {
  readonly person: Person
  readonly habitId: string
  readonly habitName: string
  readonly amount: Cents
  readonly today: Day
}) {
  yield* available(input.person)
  const rewards = yield* Rewards
  const workflows = yield* Workflows

  const started = yield* Handler.transaction(
    Effect.tap(rewards.start(input.person, input, input.today), ({ run }) =>
      workflows.begin(rewardWeek, run.runId, inputOf(run))
    )
  )

  return yield* rewards.view(started.run.rewardId)
})

export const RewardsHandlers = RewardsApi.toLayer(
  Effect.gen(function* () {
    const context = yield* Effect.context<Effect.Services<ReturnType<typeof startReward>>>()

    return {
      GetOverview: ({ person }) => getOverview(person).pipe(Effect.provideContext(context)),
      StartReward: (input) => startReward(input).pipe(Effect.provideContext(context)),
      ChangeReward: ({ person, rewardId, amount }) =>
        Effect.flatMap(Rewards, (rewards) => rewards.change(person, rewardId, amount)).pipe(
          Effect.provideContext(context)
        ),
      StopReward: ({ person, rewardId }) =>
        Effect.flatMap(Rewards, (rewards) => rewards.stop(person, rewardId)).pipe(Effect.provideContext(context))
    }
  })
)
