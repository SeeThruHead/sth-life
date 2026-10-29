import { Effect } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { WishFarmApi } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import { Plan } from "../../domains/plan/Plan.ts"
import { fundCurrentWish } from "./fund.ts"
import { holdTreat, settleHold } from "./holds.ts"

export const WishFarmHandlers = WishFarmApi.toLayer(
  Effect.map(Effect.context<Budget | Plan | Identity | ActorResolver>(), (context) =>
    WishFarmApi.of({
      FundCurrentWish: (funding) => fundCurrentWish(funding).pipe(Effect.provideContext(context)),
      HoldTreat: (holding) => holdTreat(holding).pipe(Effect.provideContext(context)),
      SettleHold: (settling) => settleHold(settling).pipe(Effect.provideContext(context))
    })
  )
)

export const internal = Internal.serve(WishFarmApi, WishFarmHandlers)
