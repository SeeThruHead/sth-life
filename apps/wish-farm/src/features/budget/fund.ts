import { Effect, Option } from "effect"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { refused, userFor } from "./people.ts"
import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import { farmCategoryOf } from "../../domains/budget/Proposal.ts"
import { Plan, wishFundedNow } from "../../domains/plan/Plan.ts"
import { monthStart } from "../../kernel/Calendar.ts"
import { cents } from "../../kernel/Money.ts"
import type { UserId } from "../../kernel/Ids.ts"

export type Funding = {
  readonly person: Internal.Person
  readonly commandId: string
  readonly kind: WishKind
  readonly amount: number
  readonly fromCategoryId: string
}

const chosen = Effect.fnUntraced(function* (userId: UserId, funding: Funding) {
  const budget = yield* Budget
  const recorded = yield* budget.funding(funding.commandId)

  if (Option.isSome(recorded)) return recorded.value
  const plan = yield* Plan
  const identity = yield* Identity
  const today = yield* identity.today(userId)
  const saved = yield* plan.saved(userId)

  const wish = yield* Effect.fromOption(Option.fromNullishOr(wishFundedNow(saved, funding.kind, today))).pipe(
    Effect.mapError(() => refused(`no ${funding.kind} is being funded`))
  )

  const snapshot = yield* budget.snapshot(userId, null).pipe(Effect.mapError((error) => refused(error.reason)))

  const wishCategories = yield* Effect.fromOption(snapshot).pipe(
    Effect.mapError(() => refused("no budget is connected"))
  )

  const categoryId = yield* Effect.fromOption(
    Option.fromNullishOr(farmCategoryOf(wishCategories.wishCategories)(wish.name))
  ).pipe(Effect.mapError(() => refused(`${wish.name} has no category in the Wish Farm group`)))

  const entry = {
    commandId: funding.commandId,
    userId,
    wishId: wish.id,
    wishName: wish.name,
    categoryId,
    fromCategoryId: funding.fromCategoryId,
    amount: funding.amount,
    month: monthStart(today)
  }

  yield* budget.recordFunding(entry)

  return entry
})

export const fundCurrentWish = Effect.fn("FundCurrentWish")(function* (funding: Funding) {
  const userId = yield* userFor(funding.person)
  const entry = yield* chosen(userId, funding)
  const budget = yield* Budget
  yield* budget
    .move(userId, {
      commandId: entry.commandId,
      from: entry.fromCategoryId,
      to: entry.categoryId,
      month: entry.month,
      amount: cents(entry.amount)
    })
    .pipe(Effect.mapError((error) => refused(error.reason)))

  return { wishName: entry.wishName }
})
