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

export const WishFarmApi = RpcGroup.make(FundCurrentWish)
