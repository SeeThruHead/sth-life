import { Effect, Option } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { monthOf } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import { Budgets, ChosenBudget } from "../../domains/budgets/Budgets.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { BudgetExists } from "../../domains/configuration/Budget.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { CopyStarted, NoCopy, YnabUnavailable } from "../../domains/ynab/Plan.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"
import { audit } from "./Audit.ts"
import { copyPlan } from "./Copy.ts"
import type { ConnectYnab, GetYnabCopy, StartYnabCopy, SyncFromYnab } from "./contract.ts"

const syncInto = Effect.fnUntraced(function* (userId: UserId, start: Month, audited: boolean) {
  const ynab = yield* Ynab
  const transactions = yield* Transactions
  const read = yield* ynab.read(userId, start).pipe(Effect.tapError((error) => ynab.failed(userId, error.message)))
  const written = yield* ynab.written(userId)
  const planned = copyPlan(read.plan, start, written)
  yield* ynab.apply(userId, planned.events, planned.written, read.plan.planName)

  if (!audited) return
  const standing = yield* transactions.standing(userId, read.month)

  yield* ynab.audited(userId, { month: read.month, differences: audit(read.plan, read.month, standing) })
})

export const syncCopy = Effect.fn("YnabCopy.sync")(function* (userId: UserId, audited = true) {
  const ynab = yield* Ynab
  const copy = yield* ynab.copy(userId)

  if (Option.isNone(copy)) return
  yield* syncInto(userId, copy.value.start, audited).pipe(
    Effect.provideService(ChosenBudget, Option.some(copy.value.budgetId))
  )
})

export const connection = Effect.fnUntraced(function* () {
  const actor = yield* Actor
  const ynab = yield* Ynab

  return yield* ynab.connection(actor.userId).pipe(
    Effect.map((planName) => ({ connected: Option.getOrNull(planName), problem: null })),
    Effect.catchTag("YnabUnavailable", (error) => Effect.succeed({ connected: null, problem: error.message }))
  )
})

type Connected = { readonly connected: string | null; readonly problem: string | null }

export const ynabCopy = Effect.fnUntraced(function* (input: Action.Input<typeof GetYnabCopy>, connected: Connected) {
  const actor = yield* Actor
  const ynab = yield* Ynab
  const stored = yield* ynab.copy(actor.userId)
  const copy = Option.map(stored, (found) => (input.audit === false ? { ...found, audit: null } : found))

  return { ...connected, copy: Option.getOrNull(copy) }
})

export const connect = Effect.fnUntraced(function* (input: Action.Input<typeof ConnectYnab>) {
  const actor = yield* Actor
  const ynab = yield* Ynab

  return { planName: yield* ynab.connect(actor.userId, input.token) }
})

export const requireConnection = Effect.fnUntraced(function* () {
  const actor = yield* Actor
  const ynab = yield* Ynab
  const planName = yield* ynab.connection(actor.userId)

  if (Option.isNone(planName)) return yield* new YnabUnavailable({ reason: "Connect YNAB first" })
})

export const startCopy = Effect.fnUntraced(function* (input: Action.Input<typeof StartYnabCopy>) {
  const actor = yield* Actor
  const ynab = yield* Ynab
  const configuration = yield* Configuration
  const copy = yield* ynab.copy(actor.userId)

  if (Option.isSome(copy)) return yield* new CopyStarted()
  const existing = yield* Effect.option(configuration.setup(actor.userId))

  if (Option.isSome(existing)) return yield* new BudgetExists()
  const today = yield* (yield* Today).of(actor.userId)
  const budgetId = yield* (yield* Budgets).opened(actor.userId)
  yield* ynab.start(actor.userId, input.start ?? monthOf(today), budgetId)

  yield* (yield* Outbox).enqueue(Ynab.syncing, { userId: actor.userId })
})

export const syncNow = Effect.fnUntraced(function* (input: Action.Input<typeof SyncFromYnab>) {
  const actor = yield* Actor
  const ynab = yield* Ynab
  const copy = yield* ynab.copy(actor.userId)

  if (Option.isNone(copy)) return yield* new NoCopy()

  yield* syncCopy(actor.userId, input.audit !== false)
})
