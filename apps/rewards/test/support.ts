import { DateTime, Effect, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"
import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { servicesWith } from "../src/app/Definition.ts"
import { migrations } from "../src/app/migrations.ts"
import { Peers, Refused, Unreachable } from "../src/features/rewards/peers.ts"
import { memoryBus } from "./memoryBus.ts"

export type World = {
  readonly missing: ReadonlyArray<string>
  readonly connected: boolean | "unreachable"
  readonly month: "refused" | number
  readonly refuseCategory: boolean
  readonly refuseAssign: boolean
  readonly unreachableAssigns: number
  readonly refuseFund: ReadonlyArray<WishKind>
  readonly calls: ReadonlyArray<string>
}

export const calm: World = {
  missing: [],
  connected: true,
  month: 900000,
  refuseCategory: false,
  refuseAssign: false,
  unreachableAssigns: 0,
  refuseFund: [],
  calls: []
}

const note = (world: Ref.Ref<World>, call: string) =>
  Ref.update(world, (state) => ({ ...state, calls: [...state.calls, call] }))

export const fakePeers = (world: Ref.Ref<World>) =>
  Layer.effect(
    Peers,
    Effect.map(Ref.get(world), (start) =>
      Peers.of({
        missing: start.missing,
        connected: () =>
          Effect.flatMap(Ref.get(world), (state) =>
            state.connected === "unreachable"
              ? Effect.fail(new Unreachable({ reason: "YNAB can't be reached right now" }))
              : Effect.succeed(state.connected)
          ),
        currentMonth: () =>
          Effect.flatMap(Ref.get(world), (state) =>
            state.month === "refused"
              ? Effect.fail(new Refused({ reason: "no budget is connected" }))
              : Effect.succeed({ month: "2026-10-01", readyToAssign: state.month })
          ),
        ensureCategory: (person, commandId) =>
          Effect.flatMap(Ref.get(world), (state) =>
            state.refuseCategory
              ? Effect.fail(new Refused({ reason: "YNAB won't make categories" }))
              : Effect.as(note(world, `category ${person} ${commandId}`), "c-reward")
          ),
        assign: (assigning) =>
          Effect.flatMap(
            Ref.modify(world, (state): readonly [World, World] => [
              state,
              { ...state, unreachableAssigns: Math.max(0, state.unreachableAssigns - 1) }
            ]),
            (state): Effect.Effect<void, Refused | Unreachable> => {
              if (state.unreachableAssigns > 0)
                return Effect.fail(new Unreachable({ reason: "YNAB can't be reached right now" }))
              if (state.refuseAssign) return Effect.fail(new Refused({ reason: "YNAB refused the change" }))

              return note(
                world,
                `assign ${assigning.person} ${assigning.commandId} ${assigning.categoryId} ${assigning.month} ${assigning.change}`
              )
            }
          ),
        fund: (funding) =>
          Effect.flatMap(Ref.get(world), (state) =>
            state.refuseFund.includes(funding.kind)
              ? Effect.fail(new Refused({ reason: `no ${funding.kind} is being funded` }))
              : Effect.as(
                  note(
                    world,
                    `fund ${funding.person} ${funding.commandId} ${funding.kind} ${funding.amount} ${funding.fromCategoryId}`
                  ),
                  funding.kind === "treat" ? "Tablet" : "FHSA 2026"
                )
          )
      })
    )
  )

export const Storage = Database.layer({ filename: ":memory:", migrations: withPlatform(migrations) })

export const servicesFor = (world: Ref.Ref<World>) => servicesWith(fakePeers(world)).pipe(Layer.provideMerge(Storage))

export const busFor = Layer.mergeAll(memoryBus(), BusRepo.layer.pipe(Layer.provide(Storage)))

export const now = DateTime.makeUnsafe("2026-10-28T16:00:00Z")

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now))
