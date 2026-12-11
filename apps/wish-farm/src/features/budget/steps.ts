import { Effect, Option, Schema } from "effect"
import { monthStart } from "../../kernel/Calendar.ts"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { Verified } from "../../domains/budget/Budget.ts"
import { farmCategoryOf, proposalsFor, savedIn } from "../../domains/budget/Proposal.ts"
import { planFrom } from "../../domains/budget/Snapshot.ts"
import type { BudgetSnapshot, Planned } from "../../domains/budget/Snapshot.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { LinkedExpense, LinkedIncome } from "../../domains/plan/Linked.ts"
import { Plan, assignedCategories, assignedThisMonth, endedSchedules, savingSince } from "../../domains/plan/Plan.ts"
import type { ConnectBudget, SetBudgetSync, YnabPreview } from "./contract.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { syncPlan } from "../../domains/budget/Sync.ts"
import type { Change, SyncPlan, Wanted } from "../../domains/budget/Sync.ts"

const caller = Effect.gen(function* () {
  const actor = yield* Actor

  return { userId: actor.userId, budget: yield* Budget }
})

const monthsIn = (snapshot: BudgetSnapshot) => (categoryId: string) =>
  [...snapshot.categories, ...snapshot.wishCategories]
    .filter((each) => each.categoryId === categoryId)
    .flatMap((each) => each.months)

const linked = <A>(decode: (planned: Planned) => Option.Option<A>, entries: ReadonlyArray<Planned>) => ({
  kept: entries.flatMap((entry) => Option.toArray(decode(entry))),
  skipped: entries.filter((entry) => Option.isNone(decode(entry))).map((entry) => entry.name)
})

export const verifyBudget = Effect.fnUntraced(function* (input: Action.Input<typeof ConnectBudget>) {
  const { userId, budget } = yield* caller

  return yield* budget.verify(userId, input.token)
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

  const connection = yield* budget.connection(userId)

  return Option.getOrNull(connection)
})

export const fetchBudget = Effect.fnUntraced(function* () {
  const { userId, budget } = yield* caller
  const identity = yield* Identity
  const plan = yield* Plan
  const today = yield* identity.today(userId)
  const saved = yield* plan.saved(userId)
  const snapshot = yield* budget.snapshot(userId, savingSince(saved.wishes, today))

  return { snapshot, assigned: assignedCategories(saved.expenses) }
})

export const fetchCategories = Effect.fnUntraced(function* () {
  const { userId, budget } = yield* caller

  return yield* budget.snapshot(userId, null)
})

export const budgetCategories = (_input: unknown, snapshot: Option.Option<BudgetSnapshot>) =>
  Effect.succeed(
    Option.match(snapshot, {
      onNone: () => [],
      onSome: (found) => found.categories.map((category) => ({ categoryId: category.categoryId, name: category.name }))
    })
  )

export const refreshFromBudget = Effect.fnUntraced(function* (
  _input: unknown,
  { snapshot, assigned }: { readonly snapshot: Option.Option<BudgetSnapshot>; readonly assigned: ReadonlySet<string> }
) {
  if (Option.isNone(snapshot)) return { connected: false, incomes: 0, expenses: 0, removed: 0, skipped: [] }
  const { userId, budget } = yield* caller
  const identity = yield* Identity
  const plan = yield* Plan
  const today = yield* identity.today(userId)
  const pulled = planFrom(snapshot.value, today, assigned)
  const incomes = linked(Schema.decodeUnknownOption(LinkedIncome), pulled.incomes)
  const expenses = linked(Schema.decodeUnknownOption(LinkedExpense), pulled.expenses)

  const { funding, ...synced } = yield* plan.syncFromBudget(
    userId,
    {
      cash: pulled.cash,
      held: pulled.held,
      incomes: incomes.kept,
      expenses: expenses.kept,
      savedFor: savedIn(snapshot.value.wishCategories),
      lines: snapshot.value.lines,
      categories: [...snapshot.value.categories, ...snapshot.value.wishCategories],
      ownCategory: farmCategoryOf(snapshot.value.wishCategories),
      monthsOf: monthsIn(snapshot.value)
    },
    today
  )

  const connection = yield* budget.connection(userId)
  const saved = (yield* plan.saved(userId)).expenses

  const ynab = preview(
    syncPlan(
      wantedOf(funding),
      snapshot.value,
      monthStart(today),
      endedSchedules(saved, today),
      assignedThisMonth(saved, today)
    )
  )

  if (Option.exists(connection, (found) => found.keepInStep))
    yield* (yield* Outbox).enqueue(Budget.keepInStep, { userId, force: false })

  return {
    connected: true,
    ynab,
    ...synced,
    skipped: [...pulled.skipped, ...incomes.skipped, ...expenses.skipped],
    targets: proposalsFor(funding, snapshot.value.wishCategories)
  }
})

type Funded = { readonly name: string; readonly thisMonth: Wanted["thisMonth"]; readonly paidFrom: string | null }

const wantedOf = (funding: ReadonlyArray<Funded>): ReadonlyArray<Wanted> =>
  funding.map((each) => ({ name: each.name, thisMonth: each.thisMonth, paidFrom: each.paidFrom }))

const viewOf = (change: Change): YnabPreview["changes"][number] => {
  if (change._tag === "SetTarget")
    return { kind: "target", name: change.name, amount: change.target?.amount ?? null, date: change.target?.by ?? null }

  return {
    kind: change._tag === "MoveCategory" ? "complete" : "unschedule",
    name: change.name,
    amount: null,
    date: null
  }
}

const preview = (sync: SyncPlan): YnabPreview => ({ changes: sync.changes.map(viewOf) })

export const setBudgetSync = Effect.fnUntraced(function* (input: Action.Input<typeof SetBudgetSync>) {
  const { userId, budget } = yield* caller
  yield* budget.setSync(userId, input)

  if (input.keepInStep) yield* (yield* Outbox).enqueue(Budget.keepInStep, { userId, force: false })

  const connection = yield* budget.connection(userId)

  return Option.getOrNull(connection)
})

export const keepBudgetInStep = Effect.fnUntraced(function* () {
  const { userId } = yield* caller

  yield* (yield* Outbox).enqueue(Budget.keepInStep, { userId, force: true })
})
