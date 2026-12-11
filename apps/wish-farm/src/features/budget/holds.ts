import { Effect, Option } from "effect"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import type * as Internal from "@sth-life/framework/Internal.ts"
import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { BudgetUnavailable } from "../../domains/budget/Budget.ts"
import type { Hold } from "../../domains/budget/BudgetRepo.ts"
import { destinationOf, heldOf, holdCategory, holdGroup } from "../../domains/budget/Holding.ts"
import type { Candidate } from "../../domains/budget/Holding.ts"
import { farmCategoryOf } from "../../domains/budget/Proposal.ts"
import type { WishCategory } from "../../domains/budget/Snapshot.ts"
import { Plan, wishFundedNow } from "../../domains/plan/Plan.ts"
import { monthStart } from "../../kernel/Calendar.ts"
import { cents } from "../../kernel/Money.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { refused, userFor } from "./people.ts"

export type Holding = { readonly person: Internal.Person; readonly holdId: string; readonly amount: number }

export type Settling = { readonly person: Internal.Person; readonly holdId: string; readonly perfect: boolean }

const categoriesFor = Effect.fnUntraced(function* (userId: UserId) {
  const budget = yield* Budget
  const snapshot = yield* budget.snapshot(userId, null).pipe(Effect.mapError((error) => refused(error.reason)))

  return yield* Effect.fromOption(snapshot).pipe(
    Effect.mapBoth({
      onSuccess: (found) => found.wishCategories,
      onFailure: () => refused("no budget is connected")
    })
  )
})

const candidate = Effect.fnUntraced(function* (
  userId: UserId,
  kind: WishKind,
  categories: ReadonlyArray<WishCategory>
) {
  const plan = yield* Plan
  const identity = yield* Identity
  const saved = yield* plan.saved(userId)
  const today = yield* identity.today(userId)
  const wish = wishFundedNow(saved, kind, today)
  const categoryId = wish === undefined ? undefined : farmCategoryOf(categories)(wish.name)

  if (wish === undefined) return undefined

  if (categoryId === undefined) return undefined

  const balance = categories
    .filter((each) => each.categoryId === categoryId)
    .reduce((sum, each) => sum + each.balance, 0)

  return { wishName: wish.name, categoryId, balance }
})

const recorded = Effect.fnUntraced(function* (userId: UserId, holding: Holding) {
  const budget = yield* Budget
  const existing = yield* budget.hold(holding.holdId)

  if (Option.isSome(existing)) return existing.value
  const identity = yield* Identity
  const today = yield* identity.today(userId)
  const month = monthStart(today)
  const categories = yield* categoriesFor(userId)
  const treat = (yield* candidate(userId, "treat", categories)) ?? { wishName: "", categoryId: "", balance: 0 }
  const amount = heldOf(holding.amount, treat.balance)

  const holdCategoryId =
    amount === 0
      ? ""
      : yield* budget
          .ensureCategory(userId, { commandId: `${holding.holdId}:category`, group: holdGroup, name: holdCategory })
          .pipe(Effect.mapError((error) => refused(error.reason)))

  const entry: Hold = {
    holdId: holding.holdId,
    userId,
    wishName: treat.wishName,
    fromCategoryId: treat.categoryId,
    holdCategoryId,
    amount,
    month,
    settlement: null
  }

  yield* budget.recordHold(entry)

  return entry
})

const moved = <A, R>(move: Effect.Effect<A, BudgetUnavailable, R>) =>
  Effect.mapError(move, (error) => refused(error.reason))

export const holdTreat = Effect.fn("HoldTreat")(function* (holding: Holding) {
  const userId = yield* userFor(holding.person)
  const entry = yield* recorded(userId, holding)
  const budget = yield* Budget

  if (entry.amount > 0)
    yield* moved(
      budget.move(userId, {
        commandId: `${entry.holdId}:hold`,
        from: entry.fromCategoryId,
        to: entry.holdCategoryId,
        month: entry.month,
        amount: cents(entry.amount)
      })
    )

  return { held: entry.amount, wishName: entry.wishName === "" ? null : entry.wishName }
})

const settlementOf = Effect.fnUntraced(function* (userId: UserId, hold: Hold, perfect: boolean) {
  if (hold.settlement !== null) return hold.settlement
  const budget = yield* Budget
  const identity = yield* Identity
  const categories = yield* categoriesFor(userId)
  const heldFrom: Candidate = { wishName: hold.wishName, categoryId: hold.fromCategoryId }

  const destination = destinationOf(
    perfect,
    { treat: yield* candidate(userId, "treat", categories), saving: yield* candidate(userId, "saving", categories) },
    heldFrom
  )

  const today = yield* identity.today(userId)
  const settlement = { ...destination, month: monthStart(today) }
  yield* budget.settleHold(hold.holdId, settlement)

  return settlement
})

export const settleHold = Effect.fn("SettleHold")(function* (settling: Settling) {
  const userId = yield* userFor(settling.person)
  const budget = yield* Budget
  const found = yield* budget.hold(settling.holdId)
  const hold = yield* Effect.fromOption(found).pipe(Effect.mapError(() => refused("nothing was held for that week")))

  if (hold.amount === 0) return { amount: 0, to: null, wishName: null }
  const settlement = yield* settlementOf(userId, hold, settling.perfect)
  yield* moved(
    budget.move(userId, {
      commandId: `${hold.holdId}:settle`,
      from: hold.holdCategoryId,
      to: settlement.categoryId,
      month: settlement.month,
      amount: cents(hold.amount)
    })
  )

  return { amount: hold.amount, to: settlement.to, wishName: settlement.wishName }
})
