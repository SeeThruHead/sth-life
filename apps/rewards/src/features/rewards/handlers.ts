import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import { isShared } from "@sth-life/framework/Internal.ts"
import type { Person } from "@sth-life/framework/Internal.ts"
import { Caller } from "@sth-life/framework/Slice.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { RewardsApi, RewardsRefused } from "@sth-life/rewards-slice/Api.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Rewards } from "../../domains/rewards/Rewards.ts"
import type { WeekRun } from "../../domains/rewards/Rewards.ts"
import { Peers } from "./peers.ts"
import { rewardWeek } from "./week.ts"

export const notShared = "Rewards need you signed in with Pocket ID in Habits and Wish Farm, so both know it's you."

export const notConnected = "Connect YNAB in Wish Farm's Settings first."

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
  const connected = yield* peers.connected(person).pipe(Effect.catchTag("Unreachable", () => Effect.succeed(null)))
  if (connected === null) return "YNAB can't be reached right now. Try again."

  return connected ? null : notConnected
})

const person = Effect.map(Caller, (caller) => caller.person)

const getOverview = Effect.fn("Rewards.getOverview")(function* () {
  const who = yield* person

  return { unavailable: yield* unavailable(who), rewards: yield* (yield* Rewards).overview(who) }
})

const startReward = Effect.fn("Rewards.startReward")(function* (input: {
  readonly habitId: string
  readonly habitName: string
  readonly today: Day
}) {
  const who = yield* person
  const reason = yield* unavailable(who)
  if (reason !== null) return yield* new RewardsRefused({ reason })
  const rewards = yield* Rewards
  const workflows = yield* Workflows
  const started = yield* Handler.transaction(
    Effect.tap(rewards.start(who, input, input.today), ({ run }) =>
      workflows.begin(rewardWeek, run.runId, inputOf(run))
    )
  )

  return yield* rewards.view(started.run.rewardId)
})

export const RewardsHandlers = RewardsApi.toLayer(
  Effect.gen(function* () {
    const context = yield* Effect.context<Exclude<Effect.Services<ReturnType<typeof startReward>>, Caller>>()

    return {
      GetOverview: () => getOverview().pipe(Effect.provideContext(context)),
      StartReward: (input) => startReward(input).pipe(Effect.provideContext(context)),
      StopReward: ({ rewardId }) =>
        Effect.flatMap(person, (who) => Effect.flatMap(Rewards, (rewards) => rewards.stop(who, rewardId))).pipe(
          Effect.provideContext(context)
        )
    }
  })
)
