import { DateTime, Effect, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"
import { servicesWith } from "../src/app/Definition.ts"
import { migrations } from "../src/app/migrations.ts"
import { Peers, Refused, Unreachable } from "../src/features/rewards/peers.ts"
import { memoryBus } from "./memoryBus.ts"

export type World = {
  readonly missing: ReadonlyArray<string>
  readonly treat: { readonly name: string; readonly balance: number } | null
  readonly refuseHold: string | null
  readonly unreachableSettles: number
  readonly calls: ReadonlyArray<string>
}

export const calm: World = {
  missing: [],
  treat: { name: "Tablet", balance: 100000 },
  refuseHold: null,
  unreachableSettles: 0,
  calls: []
}

const note = (world: Ref.Ref<World>, call: string) =>
  Ref.update(world, (state) => ({ ...state, calls: [...state.calls, call] }))

const held = (state: World, amount: number) => Math.min(amount, state.treat?.balance ?? 0)

export const fakePeers = (world: Ref.Ref<World>) =>
  Layer.effect(
    Peers,
    Effect.map(Ref.get(world), (start) =>
      Peers.of({
        missing: start.missing,
        hold: (holding) =>
          Effect.flatMap(Ref.get(world), (state) => {
            if (state.refuseHold !== null) return Effect.fail(new Refused({ reason: state.refuseHold }))
            const amount = held(state, holding.amount)

            return Effect.as(note(world, `hold ${holding.person} ${holding.holdId} ${amount}`), {
              held: amount,
              wishName: state.treat?.name ?? null
            })
          }),
        settle: (settling) =>
          Effect.flatMap(
            Ref.modify(world, (state): readonly [World, World] => [
              state,
              { ...state, unreachableSettles: Math.max(0, state.unreachableSettles - 1) }
            ]),
            (state) =>
              state.unreachableSettles > 0
                ? Effect.fail(new Unreachable({ reason: "Wish Farm can't be reached right now" }))
                : Effect.as(note(world, `settle ${settling.person} ${settling.holdId} ${settling.perfect}`), {
                    amount: 10000,
                    to: settling.perfect ? ("treat" as const) : ("saving" as const),
                    wishName: settling.perfect ? "Tablet" : "FHSA 2026"
                  })
          )
      })
    )
  )

export const Storage = Database.layer({ filename: ":memory:", migrations: withPlatform(migrations) })

export const servicesFor = (world: Ref.Ref<World>) => servicesWith(fakePeers(world)).pipe(Layer.provideMerge(Storage))

export const busFor = Layer.mergeAll(memoryBus(), BusRepo.layer.pipe(Layer.provide(Storage)))

export const now = DateTime.makeUnsafe("2026-10-28T16:00:00Z")

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now))
