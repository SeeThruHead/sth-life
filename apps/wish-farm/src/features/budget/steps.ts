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
import type { ConnectBudget, SetBudgetSync, YnabPreview } from "./contract.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { syncPlan } from "../../domains/budget/Sync.ts"
import type { Change, SyncPlan, Wanted } from "../../domains/budget/Sync.ts"
import type { Connection } from "../../domains/budget/Connection.ts"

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
  const { userId, budget } = yield* caller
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

  const connection = yield* budget.connection(userId)
  const ynab = preview(syncFor(connection, snapshot.value, funding))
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

type Funded = {
  readonly wishId: string
  readonly name: string
  readonly cost: Wanted["cost"]
  readonly fundedOn: Wanted["date"]
  readonly transferTo: string | null
  readonly since: Wanted["since"]
}

const wantedOf = (funding: ReadonlyArray<Funded>): ReadonlyArray<Wanted> =>
  funding.map((each) => ({
    wishId: each.wishId,
    name: each.name,
    cost: each.cost,
    date: each.fundedOn,
    transferTo: each.transferTo,
    since: each.since
  }))

const choosePayFrom = "Choose the YNAB account wishes are paid from"

const syncFor = (
  connection: Option.Option<Connection>,
  snapshot: BudgetSnapshot,
  funding: ReadonlyArray<Funded>
): SyncPlan => {
  const payFrom = Option.getOrNull(Option.flatMap(connection, (found) => Option.fromNullishOr(found.payFrom)))

  return payFrom === null ? { changes: [], problems: [choosePayFrom] } : syncPlan(wantedOf(funding), snapshot, payFrom)
}

const viewOf = (change: Change): YnabPreview["changes"][number] => {
  if (change._tag === "SetTarget")
    return { kind: "target", name: change.name, amount: change.target.amount, date: change.target.by }
  if (change._tag === "Unschedule") return { kind: "unschedule", name: change.name, amount: null, date: null }

  return {
    kind: change._tag === "Schedule" ? "schedule" : "move",
    name: change.name,
    amount: change.scheduled.amount,
    date: change.scheduled.date
  }
}

const preview = (sync: SyncPlan): YnabPreview => ({ changes: sync.changes.map(viewOf), problems: sync.problems })

export const setBudgetSync = Effect.fnUntraced(function* (input: Action.Input<typeof SetBudgetSync>) {
  const { userId, budget } = yield* caller
  yield* budget.setSync(userId, input)
  if (input.keepInStep) yield* (yield* Outbox).enqueue(Budget.keepInStep, { userId, force: false })

  return Option.getOrNull(yield* budget.connection(userId))
})

export const keepBudgetInStep = Effect.fnUntraced(function* () {
  const { userId } = yield* caller

  yield* (yield* Outbox).enqueue(Budget.keepInStep, { userId, force: true })
})
