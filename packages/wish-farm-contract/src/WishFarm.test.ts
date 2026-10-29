import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { FundCurrentWish, WishFarmApi, WishFarmRefused, WishKind } from "./WishFarm.ts"

describe("Wish Farm's public contract", () => {
  it("funds the treat or saving being funded now, holds and settles part of the treat, and a refusal reads as its reason", () => {
    assert.deepStrictEqual([...WishFarmApi.requests.keys()], ["FundCurrentWish", "HoldTreat", "SettleHold"])
    assert.strictEqual(FundCurrentWish._tag, "FundCurrentWish")
    assert.isTrue(Schema.is(WishKind)("saving"))
    assert.strictEqual(new WishFarmRefused({ reason: "no treat is being funded" }).message, "no treat is being funded")
  })
})
