import { Effect, Option } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import { monthOf } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"

export const budgetView = Effect.fnUntraced(function* (month: Option.Option<Month>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions
  const setup = yield* Effect.option(configuration.setup(actor.userId))

  if (Option.isNone(setup)) return Option.none()
  const today = yield* (yield* Today).of(actor.userId)
  const shown = Option.getOrElse(month, () => monthOf(today))

  return Option.some({
    name: setup.value.name,
    firstMonth: setup.value.firstMonth,
    enteredCleared: setup.value.enteredCleared,
    today,
    accounts: setup.value.accounts,
    groups: yield* configuration.groups(actor.userId),
    month: yield* transactions.month(actor.userId, shown),
    ahead: yield* transactions.ahead(actor.userId, shown),
    transactions: yield* transactions.register(actor.userId),
    scheduled: yield* transactions.upcoming(actor.userId),
    balances: yield* transactions.balances(actor.userId),
    activity: yield* transactions.activity(actor.userId),
    payees: yield* transactions.quickPayees(actor.userId),
    siteIcons: yield* transactions.siteIcons(actor.userId)
  })
})
