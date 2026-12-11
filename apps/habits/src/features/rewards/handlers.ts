import { Effect, Option } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { personOf } from "@sth-life/framework/Person.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { Rewards } from "@sth-life/rewards-contract/Remote.ts"
import { RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import type { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import type { HabitId } from "@sth-life/habits-domain/Ids.ts"
import { ChangeReward, GetRewards, RewardsApi, RewardsTools, StartReward, StopReward } from "./contract.ts"

const off = new RewardsRefused({ reason: "Rewards aren't running alongside Habits" })

const person = Effect.gen(function* () {
  const actor = yield* Actor
  const resolver = yield* ActorResolver
  const subject = yield* Effect.flatMap(resolver.subjectOf(actor.userId), Effect.fromOption).pipe(Effect.orDie)

  return personOf("habits", subject)
})

const rewards = Effect.flatMap(Effect.serviceOption(Rewards), Effect.fromOption).pipe(Effect.mapError(() => off))

const overview = Effect.fnUntraced(function* (input: { readonly habitId?: HabitId }) {
  const found = yield* Effect.serviceOption(Rewards)

  if (Option.isNone(found)) return null
  const who = yield* person

  const all = yield* found.value
    .overview(who)
    .pipe(Effect.catch((refused) => Effect.succeed({ unavailable: refused.reason, rewards: [] })))

  return {
    ...all,
    rewards: all.rewards.filter((reward) => input.habitId === undefined || reward.habitId === input.habitId)
  }
})

const started = Effect.fnUntraced(function* (input: { readonly habitId: HabitId; readonly amount: Cents }) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const identity = yield* Identity

  const habit = (yield* catalogue.listHabits(actor.userId, { includeArchived: false })).find(
    (each) => each.id === input.habitId
  )

  if (habit === undefined) return yield* new RewardsRefused({ reason: "That habit isn't here" })
  const remote = yield* rewards

  const currentPerson = yield* person

  return yield* remote.start(currentPerson, {
    habitId: habit.id,
    habitName: habit.name,
    amount: input.amount,
    today: yield* identity.today(actor.userId)
  })
})

export const getRewards = Handler.prepared(GetRewards, overview, (_input, found) => Effect.succeed(found))

export const startReward = Handler.prepared(StartReward, started, (_input, view) => Effect.succeed(view))

export const changeReward = Handler.prepared(
  ChangeReward,
  (input: { readonly rewardId: RewardId; readonly amount: Cents }) =>
    Effect.flatMap(rewards, (remote) =>
      Effect.flatMap(person, (who) => remote.change(who, input.rewardId, input.amount))
    ),
  (_input, view) => Effect.succeed(view)
)

export const stopReward = Handler.prepared(
  StopReward,
  (input: { readonly rewardId: RewardId }) =>
    Effect.flatMap(rewards, (remote) => Effect.flatMap(person, (who) => remote.stop(who, input.rewardId))),
  () => Effect.void
)

export const RewardsHandlers = RewardsApi.toLayer({
  GetRewards: getRewards.run,
  StartReward: startReward.run,
  ChangeReward: changeReward.run,
  StopReward: stopReward.run
})

export const RewardsToolHandlers = RewardsTools.toLayer(
  Effect.all({
    GetRewards: Transport.tool(getRewards),
    StartReward: Transport.tool(startReward),
    ChangeReward: Transport.tool(changeReward),
    StopReward: Transport.tool(stopReward)
  })
)
