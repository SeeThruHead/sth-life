import { Context, Effect, Layer, Schema } from "effect"
import * as Internal from "@sth-life/framework/Internal.ts"
import type { Person } from "@sth-life/framework/Person.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { RewardsApi, RewardsRefused, unit } from "./Rewards.ts"
import type { Cents, Overview, RewardId, RewardView } from "./Rewards.ts"

export type Starting = {
  readonly habitId: string
  readonly habitName: string
  readonly amount: Cents
  readonly today: Day
}

export class Rewards extends Context.Service<
  Rewards,
  {
    overview(person: Person): Effect.Effect<Overview, RewardsRefused>
    start(person: Person, starting: Starting): Effect.Effect<RewardView, RewardsRefused>
    change(person: Person, rewardId: RewardId, amount: Cents): Effect.Effect<RewardView, RewardsRefused>
    stop(person: Person, rewardId: RewardId): Effect.Effect<void, RewardsRefused>
  }
>()("sth-life/rewards-contract/Rewards") {}

const unreachable = new RewardsRefused({ reason: "Rewards can't be reached right now. Try again." })

const refused = <A, E, R>(call: Effect.Effect<A, E, R>) =>
  Effect.mapError(call, (error) => (Schema.is(RewardsRefused)(error) ? error : unreachable)).pipe(
    Effect.catchDefect(() => Effect.fail(unreachable))
  )

export const remote = Layer.effect(
  Rewards,
  Effect.map(Internal.client(unit, RewardsApi), (client) =>
    Rewards.of({
      overview: (person) => refused(client.GetOverview({ person })),
      start: (person, starting) => refused(client.StartReward({ person, ...starting })),
      change: (person, rewardId, amount) => refused(client.ChangeReward({ person, rewardId, amount })),
      stop: (person, rewardId) => refused(client.StopReward({ person, rewardId }))
    })
  )
)
