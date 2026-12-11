import { Effect } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { milliunits } from "../../kernel/Money.ts"
import { monthOf } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { Currency, shown } from "../../domains/configuration/Budget.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { AccountNotEmpty } from "../../domains/configuration/Account.ts"
import type { Account } from "../../domains/configuration/Account.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import type {
  AddCategory,
  AddGroup,
  CloseAccount,
  CreateBudget,
  GetBudget,
  OpenAccount,
  RenameCategory,
  ReopenAccount,
  SetCategoryHidden,
  SetEnteredCleared,
  SetTarget,
  SnoozeTarget
} from "./contract.ts"

export const getBudget = Effect.fnUntraced(function* (input: Action.Input<typeof GetBudget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const setup = yield* configuration.setup(actor.userId)

  return shown(setup, input.withHidden ?? false)
})

export const createBudget = Effect.fnUntraced(function* (input: Action.Input<typeof CreateBudget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const days = yield* Today
  const today = yield* days.of(actor.userId)

  return yield* configuration.createBudget(actor.userId, {
    name: input.name,
    currency: input.currency ?? Currency.make("CAD"),
    firstMonth: input.firstMonth ?? monthOf(today)
  })
})

export const setEnteredCleared = Effect.fnUntraced(function* (input: Action.Input<typeof SetEnteredCleared>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  yield* configuration.setEnteredCleared(actor.userId, input.cleared)
})

const startingDay = (today: Day, firstMonth: Month): Day => {
  const first = Day.make(`${firstMonth}-01`)

  return today < first ? first : today
}

export const cardPaymentsGroup = GroupName.make("Credit Card Payments")

const paymentCategoryFor = Effect.fnUntraced(function* (account: Account) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  const category = yield* configuration.addInGroupNamed(
    actor.userId,
    cardPaymentsGroup,
    CategoryName.make(account.name.slice(0, 50))
  )

  yield* transactions.openCard(actor.userId, account.id, category.id)
})

export const openAccount = Effect.fnUntraced(function* (input: Action.Input<typeof OpenAccount>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  const account = yield* configuration.openAccount(actor.userId, {
    name: input.name,
    kind: input.kind,
    onBudget: input.onBudget
  })

  const card = input.kind === "credit_card" && input.onBudget

  if (card) yield* paymentCategoryFor(account)
  const balance = input.balance ?? 0

  if (balance === 0) return account
  const setup = yield* configuration.setup(actor.userId)
  const today = yield* (yield* Today).of(actor.userId)
  yield* transactions.startingBalance(actor.userId, {
    accountId: account.id,
    onBudget: input.onBudget,
    card,
    date: startingDay(today, setup.firstMonth),
    amount: milliunits(balance)
  })

  return account
})

export const closeAccount = Effect.fnUntraced(function* (input: Action.Input<typeof CloseAccount>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions
  yield* configuration.requireOpenAccount(actor.userId, input.accountId)
  const balance = yield* transactions.working(actor.userId, input.accountId)

  if (balance !== 0) return yield* new AccountNotEmpty({ accountId: input.accountId, balance })

  return yield* configuration.setAccountClosed(actor.userId, input.accountId, true)
})

export const reopenAccount = Effect.fnUntraced(function* (input: Action.Input<typeof ReopenAccount>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.setAccountClosed(actor.userId, input.accountId, false)
})

export const addGroup = Effect.fnUntraced(function* (input: Action.Input<typeof AddGroup>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.addGroup(actor.userId, input.name)
})

export const addCategory = Effect.fnUntraced(function* (input: Action.Input<typeof AddCategory>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.addCategory(actor.userId, input.groupId, input.name)
})

export const renameCategory = Effect.fnUntraced(function* (input: Action.Input<typeof RenameCategory>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.renameCategory(actor.userId, input.categoryId, input.name)
})

export const setCategoryHidden = Effect.fnUntraced(function* (input: Action.Input<typeof SetCategoryHidden>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.setCategoryHidden(actor.userId, input.categoryId, input.hidden)
})

export const snoozeTarget = Effect.fnUntraced(function* (input: Action.Input<typeof SnoozeTarget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  yield* configuration.snoozeTarget(actor.userId, input.categoryId, input.month)
})

export const setTarget = Effect.fnUntraced(function* (input: Action.Input<typeof SetTarget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  yield* configuration.setTarget(actor.userId, input.categoryId, input.target)
})
