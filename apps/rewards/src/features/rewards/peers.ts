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

export type Funding = {
  readonly person: string
  readonly commandId: string
  readonly kind: WishKind
  readonly amount: number
  readonly fromCategoryId: string
}

export type Assigning = {
  readonly person: string
  readonly commandId: string
  readonly categoryId: string
  readonly month: string
  readonly change: number
}

export class Peers extends Context.Service<
  Peers,
  {
    readonly missing: ReadonlyArray<string>
    connected(person: string): Effect.Effect<boolean, Unreachable>
    currentMonth(
      person: string
    ): Effect.Effect<{ readonly month: string; readonly readyToAssign: number }, Refused | Unreachable>
    ensureCategory(person: string, commandId: string): Effect.Effect<string, Refused | Unreachable>
    assign(assigning: Assigning): Effect.Effect<void, Refused | Unreachable>
    fund(funding: Funding): Effect.Effect<string, Refused | Unreachable>
  }
>()("rewards/features/rewards/Peers") {}
