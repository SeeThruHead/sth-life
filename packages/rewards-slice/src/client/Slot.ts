import { Effect, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import { defineMessageUnion } from "foldkit/message"
import { Day } from "@sth-life/kernel/Day.ts"
import { Overview, RewardId, RewardView } from "../Api.ts"
import type { RewardsRefused } from "../Api.ts"
import type { WeekState, WeekView } from "../Api.ts"
import { RewardsClient } from "./RewardsClient.ts"

export const Opening = Schema.Struct({ habitId: Schema.NullOr(Schema.String), habitName: Schema.String })
export type Opening = typeof Opening.Type

export const Model = Schema.Struct({
  open: Schema.NullOr(Opening),
  overview: Schema.NullOr(Overview),
  busy: Schema.Boolean,
  error: Schema.NullOr(Schema.String)
})
export type Model = typeof Model.Type

export const initial: Model = { open: null, overview: null, busy: false, error: null }

export const Message = defineMessageUnion({
  Opened: { opening: Opening },
  Closed: {},
  Loaded: { overview: Overview },
  PressedStart: { habitId: Schema.String, habitName: Schema.String, today: Day },
  PressedStop: { rewardId: RewardId },
  Started: { reward: RewardView },
  Stopped: {},
  Failed: { reason: Schema.String }
})
export type Message = typeof Message.Type

export type Return = Update.Return<Model, Message, RewardsClient>

const failed = (error: RewardsRefused) => Effect.succeed(Message.Failed({ reason: error.reason }))

export const Load = Command.define("Rewards.Load", {
  messages: [Message.Loaded, Message.Failed],
  execute: Effect.flatMap(RewardsClient, (client) => client.overview).pipe(
    Effect.map((overview) => Message.Loaded({ overview })),
    Effect.catch(failed)
  )
})

export const Start = Command.define("Rewards.Start", {
  args: { habitId: Schema.String, habitName: Schema.String, today: Day },
  messages: [Message.Started, Message.Failed],
  execute: (input) =>
    Effect.flatMap(RewardsClient, (client) => client.start(input)).pipe(
      Effect.map((reward) => Message.Started({ reward })),
      Effect.catch(failed)
    )
})

export const Stop = Command.define("Rewards.Stop", {
  args: { rewardId: RewardId },
  messages: [Message.Stopped, Message.Failed],
  execute: (input) =>
    Effect.flatMap(RewardsClient, (client) => client.stop(input.rewardId)).pipe(
      Effect.as(Message.Stopped()),
      Effect.catch(failed)
    )
})

const withRewards = (model: Model, rewards: (all: ReadonlyArray<RewardView>) => ReadonlyArray<RewardView>): Model =>
  model.overview === null
    ? model
    : { ...model, overview: { ...model.overview, rewards: rewards(model.overview.rewards) } }

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Opened: ({ opening }) => ({ model: { ...model, open: opening, busy: true, error: null }, commands: [Load()] }),
    Closed: () => ({ model: { ...model, open: null, error: null } }),
    Loaded: ({ overview }) => ({ model: { ...model, overview, busy: false } }),
    PressedStart: (input) => ({ model: { ...model, busy: true, error: null }, commands: [Start(input)] }),
    PressedStop: ({ rewardId }) => ({ model: { ...model, busy: true, error: null }, commands: [Stop({ rewardId })] }),
    Started: ({ reward }) => ({ model: { ...withRewards(model, (all) => [...all, reward]), busy: false } }),
    Stopped: () => ({ model: { ...model, busy: true }, commands: [Load()] }),
    Failed: ({ reason }) => ({ model: { ...model, busy: false, error: reason } })
  })

export const rewardFor = (model: Model, habitId: string): RewardView | undefined =>
  model.overview?.rewards.find((reward) => reward.habitId === habitId)

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export const weekLabel = (week: string): string =>
  `Week of ${months[Number(week.slice(5, 7)) - 1] ?? ""} ${Number(week.slice(8, 10))}`

export const money = (cents: number): string =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2
  }).format(cents / 100)

const wish = (week: WeekView): string => week.wishName ?? "your wish"

const wording: { readonly [S in WeekState]: (week: WeekView, amount: number) => string } = {
  holding: (_week, amount) => `${money(amount)} is being set aside`,
  waiting: (_week, amount) => `${money(amount)} set aside, waiting for the week to end`,
  treat: (week, amount) => `Perfect week: ${money(amount)} went to ${wish(week)}`,
  saving: (week, amount) => `Not perfect: ${money(amount)} went to ${wish(week)}`,
  kept: (week, amount) => `${money(amount)} stays in Habit reward: ${week.note ?? "Wish Farm couldn't take it"}`,
  skipped: (week) => `Didn't count: ${week.note ?? "the money couldn't be set aside"}`,
  stuck: (week) => `Trying again: ${week.note ?? "something went wrong"}`
}

export const weekText = (week: WeekView, amount: number): string => wording[week.state](week, amount)

export const summary = (reward: RewardView): string =>
  `${money(reward.amount)} on a perfect week of ${reward.habitName}: a perfect week goes to the treat Wish Farm is funding, any other week to the saving.`
