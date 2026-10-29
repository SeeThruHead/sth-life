import { Context, Schema } from "effect"
import type { Effect } from "effect"
import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"

export class Refused extends Schema.TaggedError<Refused, { readonly brand: unique symbol }>()("Refused", {
  reason: Schema.String
}) {
  override get message() {
    return this.reason
  }
}

export class Unreachable extends Schema.TaggedError<Unreachable, { readonly brand: unique symbol }>()("Unreachable", {
  reason: Schema.String
}) {
  override get message() {
    return this.reason
  }
}

export type Holding = { readonly person: string; readonly holdId: string; readonly amount: number }

export type Settling = { readonly person: string; readonly holdId: string; readonly perfect: boolean }

export class Peers extends Context.Service<
  Peers,
  {
    readonly missing: ReadonlyArray<string>
    hold(
      holding: Holding
    ): Effect.Effect<{ readonly held: number; readonly wishName: string | null }, Refused | Unreachable>
    settle(
      settling: Settling
    ): Effect.Effect<
      { readonly amount: number; readonly to: WishKind | null; readonly wishName: string | null },
      Refused | Unreachable
    >
  }
>()("rewards/features/rewards/Peers") {}
