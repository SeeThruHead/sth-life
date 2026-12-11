import { Effect, Option } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { personOf } from "@sth-life/framework/Person.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { Rewards } from "@sth-life/rewards-contract/Remote.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { GetRewards, RewardsApi, RewardsTools } from "./contract.ts"

const overview = Effect.fnUntraced(function* (input: { readonly habitId?: string }) {
  const found = yield* Effect.serviceOption(Rewards)

  if (Option.isNone(found)) return null
  const actor = yield* Actor
  const resolver = yield* ActorResolver
  const subject = yield* Effect.flatMap(resolver.subjectOf(actor.userId), Effect.fromOption).pipe(Effect.orDie)

  const all = yield* found.value
    .overview(personOf("wish-farm", subject))
    .pipe(Effect.catch((refused) => Effect.succeed({ unavailable: refused.reason, rewards: [] })))

  return {
    ...all,
    rewards: all.rewards.filter((reward) => input.habitId === undefined || reward.habitId === input.habitId)
  }
})

export const getRewards = Handler.prepared(GetRewards, overview, (_input, found) => Effect.succeed(found))

export const RewardsHandlers = RewardsApi.toLayer({ GetRewards: getRewards.run })

export const RewardsToolHandlers = RewardsTools.toLayer(Effect.all({ GetRewards: Transport.tool(getRewards) }))
