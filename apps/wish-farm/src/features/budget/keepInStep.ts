import { Effect, Exit, Option } from "effect"
import { DeliveryFailed } from "@sth-life/framework/Outbox.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { BudgetUnavailable } from "../../domains/budget/Budget.ts"
import { syncPlan } from "../../domains/budget/Sync.ts"
import type { Wanted } from "../../domains/budget/Sync.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { Plan, savingSince } from "../../domains/plan/Plan.ts"
import type { UserId } from "../../kernel/Ids.ts"

export type Job = { readonly userId: UserId; readonly force: boolean }

const rounds = 3

type Settled = { readonly made: number; readonly left: number; readonly problems: ReadonlyArray<string> }

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

const outcomeOf = (settled: Settled, today: Day): string => {
  const problems = settled.problems.length === 0 ? "" : ` ${settled.problems.join(". ")}.`
  if (settled.left > 0)
    return `On ${today}, ${plural(settled.left, "change")} to YNAB didn't take; trying again.${problems}`
  const made = settled.made === 0 ? "" : `, after ${plural(settled.made, "change")}`

  return `YNAB matched the plan on ${today}${made}.${problems}`
}

const wanted = Effect.fnUntraced(function* (userId: UserId, today: Day) {
  const plan = yield* Plan
  const funding = yield* plan.funding(userId, today)

  return funding.map((each): Wanted => ({
    wishId: each.wishId,
    name: each.name,
    cost: each.cost,
    date: each.fundedOn,
    transferTo: each.transferTo,
    since: each.since
  }))
})

const round = Effect.fnUntraced(function* (userId: UserId, payFrom: string, today: Day) {
  const budget = yield* Budget
  const plan = yield* Plan
  const since = savingSince((yield* plan.saved(userId)).wishes, today)
  const snapshot = yield* budget
    .snapshot(userId, since)
    .pipe(Effect.flatMap((found) => Effect.orDie(Effect.fromOption(found))))

  return syncPlan(yield* wanted(userId, today), snapshot, payFrom)
})

const settle: (
  userId: UserId,
  payFrom: string,
  today: Day,
  left: number,
  made: number
) => Effect.Effect<Settled, BudgetUnavailable, Budget | Plan> = Effect.fnUntraced(function* (
  userId: UserId,
  payFrom: string,
  today: Day,
  left: number,
  made: number
) {
  const budget = yield* Budget
  const sync = yield* round(userId, payFrom, today)
  if (sync.changes.length === 0 || left === 0) return { made, left: sync.changes.length, problems: sync.problems }
  const exits = yield* Effect.forEach(sync.changes, (change) => Effect.exit(budget.apply(userId, change)))

  return yield* settle(userId, payFrom, today, left - 1, made + exits.filter(Exit.isSuccess).length)
})

const run = Effect.fnUntraced(function* (job: Job) {
  const budget = yield* Budget
  const identity = yield* Identity
  const connection = Option.getOrNull(yield* budget.connection(job.userId))
  if (connection === null) return
  if (!job.force && !connection.keepInStep) return
  if (connection.payFrom === null)
    return yield* budget.recordSync(job.userId, "Choose the YNAB account wishes are paid from")
  const today = yield* identity.today(job.userId)
  const settled = yield* settle(job.userId, connection.payFrom, today, rounds, 0).pipe(
    Effect.tapError((error) => budget.recordSync(job.userId, `Couldn't reach YNAB on ${today}: ${error.reason}`))
  )
  yield* budget.recordSync(job.userId, outcomeOf(settled, today))
  if (settled.left > 0) return yield* new DeliveryFailed({ message: outcomeOf(settled, today) })
})

export const keepInStep = (job: Job): Effect.Effect<void, DeliveryFailed, Budget | Plan | Identity> =>
  run(job).pipe(
    Effect.provideService(Actor, Actor.of({ userId: job.userId })),
    Effect.catchTag("BudgetUnavailable", (error) => Effect.fail(new DeliveryFailed({ message: error.reason }))),
    Effect.withSpan("Budget.keepInStep")
  )
