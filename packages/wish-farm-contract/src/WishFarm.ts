import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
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

export const FundCurrentWish = Action.procedure("FundCurrentWish", {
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

export const HoldTreat = Action.procedure("HoldTreat", {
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

export const SettleHold = Action.procedure("SettleHold", {
  payload: { person: Person, holdId: HoldId, perfect: Schema.Boolean },
  success: Settled,
  error: WishFarmRefused
})

export const WishFarmApi = Action.procedures(FundCurrentWish, HoldTreat, SettleHold)
