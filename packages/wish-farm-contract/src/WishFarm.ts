import { Schema } from "effect"
import { Rpc, RpcGroup } from "effect/rpc"
import { Person } from "@sth-life/framework/Internal.ts"

export class WishFarmRefused extends Schema.TaggedError<WishFarmRefused, { readonly brand: unique symbol }>()(
  "WishFarmRefused",
  { reason: Schema.String }
) {
  override get message() {
    return this.reason
  }
}

export const WishKind = Schema.Literals(["treat", "saving"])
export type WishKind = typeof WishKind.Type

export const FundCurrentWish = Rpc.make("FundCurrentWish", {
  payload: {
    person: Person,
    commandId: Schema.String.check(Schema.isNonEmpty()),
    kind: WishKind,
    amount: Schema.Int.check(Schema.isGreaterThan(0)),
    fromCategoryId: Schema.String
  },
  success: Schema.Struct({ wishName: Schema.String }),
  error: WishFarmRefused
})

export const HoldId = Schema.String.check(Schema.isNonEmpty())

export const HoldTreat = Rpc.make("HoldTreat", {
  payload: { person: Person, holdId: HoldId, amount: Schema.Int.check(Schema.isGreaterThan(0)) },
  success: Schema.Struct({ held: Schema.Int, wishName: Schema.NullOr(Schema.String) }),
  error: WishFarmRefused
})

export const Settled = Schema.Struct({
  amount: Schema.Int,
  to: Schema.NullOr(WishKind),
  wishName: Schema.NullOr(Schema.String)
})
export type Settled = typeof Settled.Type

export const SettleHold = Rpc.make("SettleHold", {
  payload: { person: Person, holdId: HoldId, perfect: Schema.Boolean },
  success: Settled,
  error: WishFarmRefused
})

export const WishFarmApi = RpcGroup.make(FundCurrentWish, HoldTreat, SettleHold)
