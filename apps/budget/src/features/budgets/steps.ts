import { Effect, Option } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import type { BudgetId, UserId } from "../../kernel/Ids.ts"
import type { BudgetName } from "../../domains/configuration/Budget.ts"
import { monthOf } from "../../kernel/Month.ts"
import { Budgets, ChosenBudget } from "../../domains/budgets/Budgets.ts"
import { Currency, newBudgetName } from "../../domains/configuration/Budget.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"
import { cardPaymentsGroup } from "../configuration/steps.ts"
import type { CopyBudget, DeleteBudget, ListBudgets, NewBudget, OpenBudget, RenameBudget } from "./contract.ts"

const inBudget =
  (budgetId: BudgetId) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provideService(effect, ChosenBudget, Option.some(budgetId))

const summaryOf = Effect.fnUntraced(function* (userId: UserId, budgetId: BudgetId) {
  const configuration = yield* Configuration
  const setup = yield* Effect.option(configuration.setup(userId)).pipe(inBudget(budgetId))

  return { id: budgetId, name: Option.getOrNull(Option.map(setup, (found) => found.name)) }
})

export const listBudgets = Effect.fnUntraced(function* (input: Action.Input<typeof ListBudgets>) {
  const actor = yield* Actor
  const budgets = yield* Budgets
  const ids = yield* budgets.list(actor.userId)
  const named = input.names !== false

  return {
    open: yield* budgets.opened(actor.userId),
    budgets: yield* Effect.forEach(ids, (id) =>
      named ? summaryOf(actor.userId, id) : Effect.succeed({ id, name: null })
    )
  }
})

export const openBudget = Effect.fnUntraced(function* (input: Action.Input<typeof OpenBudget>) {
  const actor = yield* Actor

  yield* (yield* Budgets).open(actor.userId, input.budgetId)
})

const startEmpty = Effect.fnUntraced(function* (userId: UserId, budgetId: BudgetId, name: BudgetName) {
  const today = yield* (yield* Today).of(userId)
  const budget = { name, currency: Currency.make("CAD"), firstMonth: monthOf(today) }
  yield* (yield* Configuration).createBudget(userId, budget).pipe(Effect.orDie, inBudget(budgetId))
})

export const newBudget = Effect.fnUntraced(function* (input: Action.Input<typeof NewBudget>) {
  const actor = yield* Actor
  const budgetId = yield* (yield* Budgets).add(actor.userId)
  yield* startEmpty(actor.userId, budgetId, input.name ?? newBudgetName)

  return { budgetId }
})

export const copyBudget = Effect.fnUntraced(function* (input: Action.Input<typeof CopyBudget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const source = yield* configuration.setup(actor.userId)
  const today = yield* (yield* Today).of(actor.userId)
  const budgetId = yield* (yield* Budgets).add(actor.userId)
  const groups = source.groups.filter((group) => group.name !== cardPaymentsGroup)
  const budget = { name: input.name, currency: source.currency, firstMonth: monthOf(today) }
  yield* configuration.startFrom(actor.userId, budget, groups).pipe(Effect.orDie, inBudget(budgetId))

  return { budgetId }
})

export const renameBudget = Effect.fnUntraced(function* (input: Action.Input<typeof RenameBudget>) {
  const actor = yield* Actor

  yield* (yield* Configuration).renameBudget(actor.userId, input.name)
})

export const deleteBudget = Effect.fnUntraced(function* (input: Action.Input<typeof DeleteBudget>) {
  const actor = yield* Actor
  const ynab = yield* Ynab
  const copy = yield* ynab.copy(actor.userId)
  const copiedInto = Option.map(copy, (found) => found.budgetId)
  const budgets = yield* Budgets
  const last = (yield* budgets.list(actor.userId)).length === 1
  const open = yield* budgets.remove(actor.userId, input.budgetId)

  if (last) yield* startEmpty(actor.userId, open, newBudgetName)

  if (Option.contains(copiedInto, input.budgetId)) yield* ynab.stop(actor.userId)

  return { open }
})
