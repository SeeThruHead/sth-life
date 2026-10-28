import { Effect, Option } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { WishFarmApi, WishFarmRefused } from "@sth-life/wish-farm-contract/WishFarm.ts"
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

const refused = (reason: string) => new WishFarmRefused({ reason })

const userFor = Effect.fnUntraced(function* (person: Internal.Person) {
  const resolver = yield* ActorResolver
  const subject = yield* Effect.fromOption(Internal.subjectFor("wish-farm", person)).pipe(
    Effect.mapError(() => refused("that person doesn't use Wish Farm"))
  )

  return yield* Effect.fromOption(yield* resolver.userOf(subject)).pipe(
    Effect.mapError(() => refused("that person doesn't use Wish Farm"))
  )
})

const chosen = Effect.fnUntraced(function* (userId: UserId, funding: Funding) {
  const budget = yield* Budget
  const recorded = yield* budget.funding(funding.commandId)
  if (Option.isSome(recorded)) return recorded.value
  const plan = yield* Plan
  const identity = yield* Identity
  const today = yield* identity.today(userId)
  const wish = yield* Effect.fromOption(
    Option.fromNullishOr(wishFundedNow(yield* plan.saved(userId), funding.kind, today))
  ).pipe(Effect.mapError(() => refused(`no ${funding.kind} is being funded`)))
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

export const WishFarmHandlers = WishFarmApi.toLayer(
  Effect.map(Effect.context<Budget | Plan | Identity | ActorResolver>(), (context) =>
    WishFarmApi.of({
      FundCurrentWish: (funding) => fundCurrentWish(funding).pipe(Effect.provideContext(context))
    })
  )
)

export const internal = Internal.serve(WishFarmApi, WishFarmHandlers)
