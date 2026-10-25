import { Effect, Option, Schema } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { Verified } from "../../domains/budget/Budget.ts"
import { proposalsFor, savedIn } from "../../domains/budget/Proposal.ts"
import { planFrom } from "../../domains/budget/Snapshot.ts"
import type { BudgetSnapshot, Planned } from "../../domains/budget/Snapshot.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { LinkedExpense, LinkedIncome } from "../../domains/plan/Linked.ts"
import { Plan, savingSince } from "../../domains/plan/Plan.ts"
import type { ConnectBudget } from "./contract.ts"

const caller = Effect.gen(function* () {
  const actor = yield* Actor

  return { userId: actor.userId, budget: yield* Budget }
})

const linked = <A>(decode: (planned: Planned) => Option.Option<A>, entries: ReadonlyArray<Planned>) => ({
  kept: entries.flatMap((entry) => Option.toArray(decode(entry))),
  skipped: entries.filter((entry) => Option.isNone(decode(entry))).map((entry) => entry.name)
})

export const verifyBudget = Effect.fnUntraced(function* (input: Action.Input<typeof ConnectBudget>) {
  const budget = yield* Budget

  return yield* budget.verify(input.token)
})

export const rememberBudget = Effect.fnUntraced(function* (
  _input: Action.Input<typeof ConnectBudget>,
  verified: Verified
) {
  const { userId, budget } = yield* caller

  return yield* budget.remember(userId, verified)
})

export const disconnectBudget = Effect.fnUntraced(function* () {
  const { userId, budget } = yield* caller

  return yield* budget.disconnect(userId)
})

export const getBudgetConnection = Effect.fnUntraced(function* () {
  const { userId, budget } = yield* caller

  return Option.getOrNull(yield* budget.connection(userId))
})

export const fetchBudget = Effect.fnUntraced(function* () {
  const { userId, budget } = yield* caller
  const identity = yield* Identity
  const plan = yield* Plan
  const today = yield* identity.today(userId)
  const since = savingSince((yield* plan.saved(userId)).wishes, today)

  return yield* budget.snapshot(userId, since)
})

export const refreshFromBudget = Effect.fnUntraced(function* (
  _input: unknown,
  snapshot: Option.Option<BudgetSnapshot>
) {
  if (Option.isNone(snapshot)) return { connected: false, incomes: 0, expenses: 0, removed: 0, skipped: [] }
  const { userId } = yield* caller
  const identity = yield* Identity
  const plan = yield* Plan
  const today = yield* identity.today(userId)
  const pulled = planFrom(snapshot.value, today)
  const incomes = linked(Schema.decodeUnknownOption(LinkedIncome), pulled.incomes)
  const expenses = linked(Schema.decodeUnknownOption(LinkedExpense), pulled.expenses)
  const { funding, ...synced } = yield* plan.syncFromBudget(
    userId,
    {
      cash: pulled.cash,
      incomes: incomes.kept,
      expenses: expenses.kept,
      savedFor: savedIn(snapshot.value.wishCategories)
    },
    today
  )

  return {
    connected: true,
    ...synced,
    skipped: [...pulled.skipped, ...incomes.skipped, ...expenses.skipped],
    targets: proposalsFor(funding, snapshot.value.wishCategories)
  }
})
