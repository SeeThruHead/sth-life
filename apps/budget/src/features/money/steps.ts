import { Effect } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { monthOf } from "../../kernel/Month.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import type { Budgeted } from "../../domains/transactions/Ledger.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import type { AssignMoney, GetMonth, MoveMoney } from "./contract.ts"
import { monthView } from "./MonthView.ts"

const exists = Effect.fnUntraced(function* (userId: UserId, end: Budgeted) {
  const configuration = yield* Configuration

  if (end._tag === "Category") yield* configuration.requireCategory(userId, end.categoryId)
})

export const assignMoney = Effect.fnUntraced(function* (input: Action.Input<typeof AssignMoney>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, input.month)
  yield* configuration.requireCategory(actor.userId, input.categoryId)
  yield* transactions.assign(actor.userId, input.categoryId, input.month, input.amount)
})

export const moveMoney = Effect.fnUntraced(function* (input: Action.Input<typeof MoveMoney>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, input.month)
  yield* exists(actor.userId, input.from)
  yield* exists(actor.userId, input.to)
  const fromMonth = input.fromMonth ?? input.month

  if (fromMonth === input.month || input.from._tag !== "Category" || input.to._tag !== "Category")
    return yield* transactions.move(actor.userId, {
      month: input.month,
      from: input.from,
      to: input.to,
      amount: input.amount
    })
  yield* configuration.requireMonth(actor.userId, fromMonth)
  yield* transactions.moveAcross(actor.userId, {
    fromMonth,
    from: input.from.categoryId,
    toMonth: input.month,
    to: input.to.categoryId,
    amount: input.amount
  })
})

export const getMonth = Effect.fnUntraced(function* (input: Action.Input<typeof GetMonth>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions
  const days = yield* Today
  const month = input.month ?? (yield* Effect.map(days.of(actor.userId), monthOf))

  yield* configuration.requireMonth(actor.userId, month)
  const groups = yield* configuration.groups(actor.userId)
  const amounts = yield* transactions.month(actor.userId, month)

  return monthView(groups, amounts)
})
