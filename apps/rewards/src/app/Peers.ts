import { Effect, Layer, Schema } from "effect"
import * as Internal from "@sth-life/framework/Internal.ts"
import { WishFarmApi } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Peers, Refused, Unreachable } from "../features/rewards/peers.ts"

const names = { habits: "Habits", "wish-farm": "Wish Farm" } as const

type Unit = keyof typeof names

export const needed: ReadonlyArray<Unit> = ["habits", "wish-farm"]

const isRefusal = Schema.is(Schema.TaggedStruct("WishFarmRefused", { reason: Schema.String }))

const outage = new Unreachable({ reason: "Wish Farm can't be reached right now" })

const sorted = <A, E, R>(call: Effect.Effect<A, E, R>) =>
  call.pipe(
    Effect.mapError((error) => (isRefusal(error) ? new Refused({ reason: error.reason }) : outage)),
    Effect.catchDefect(() => Effect.fail(outage))
  )

const person = (value: string) => Internal.Person.make(value)

export const layer = Layer.effect(
  Peers,
  Effect.gen(function* () {
    const wishFarm = yield* Effect.option(Internal.client("wish-farm", WishFarmApi))
    const present = yield* Internal.running

    const withWishFarm = Effect.fromOption(wishFarm).pipe(
      Effect.mapError(() => new Unreachable({ reason: "Wish Farm isn't running in this suite" }))
    )

    return Peers.of({
      missing: needed.filter((peer) => !present.has(peer)).map((peer) => names[peer]),
      hold: (holding) =>
        Effect.flatMap(withWishFarm, (client) =>
          sorted(client.HoldTreat({ ...holding, person: person(holding.person) }))
        ),
      settle: (settling) =>
        Effect.flatMap(withWishFarm, (client) =>
          sorted(client.SettleHold({ ...settling, person: person(settling.person) }))
        )
    })
  })
)
