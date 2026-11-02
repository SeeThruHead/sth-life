import { Effect, Option, Result } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import type { Repeat } from "../../domains/transactions/Schedule.ts"
import { monthOf } from "../../kernel/Month.ts"
import type { AccountId, CategoryId, TransactionId } from "../../kernel/Ids.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { neededIn } from "../../domains/configuration/Category.ts"
import {
  TransferAmount,
  categoriesOf,
  edited,
  transferDirection,
  transferPlacementFor,
  transferPlacements
} from "../../domains/transactions/Ledger.ts"
import type { Placement, Recorded, TransferEnd } from "../../domains/transactions/Ledger.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { searched } from "../../domains/transactions/PayeeMatching.ts"
import { Memo, Payee, clearedOf } from "../../domains/transactions/Transaction.ts"
import type { Flag } from "../../domains/transactions/Transaction.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { autoAssignments } from "../../domains/transactions/BudgetMonth.ts"
import type {
  PinPayee,
  SetPayeeIcon,
  UnpinPayee,
  AddPayee,
  ApproveTransactions,
  ClearTransactions,
  EditTransaction,
  FlagTransactions,
  RecordTransfer,
  DeleteTransactions,
  ListPayees,
  ListTransactions,
  RecordTransaction,
  RenamePayee,
  EnterScheduled,
  ListScheduled,
  ReconcileAccount,
  AutoAssign,
  ScheduleTransaction
} from "./contract.ts"

export const pinPayee = Effect.fnUntraced(function* (input: Action.Input<typeof PinPayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.pinPayee(actor.userId, input.payeeId, input.position ?? null)
})

export const unpinPayee = Effect.fnUntraced(function* (input: Action.Input<typeof UnpinPayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.unpinPayee(actor.userId, input.payeeId)
})

export const setPayeeIcon = Effect.fnUntraced(function* (input: Action.Input<typeof SetPayeeIcon>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.setPayeeIcon(actor.userId, input.payeeId, input.icon)
})

export const listPayees = Effect.fnUntraced(function* (input: Action.Input<typeof ListPayees>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return searched(yield* transactions.payees(actor.userId), input.search ?? "")
})

export const addPayee = Effect.fnUntraced(function* (input: Action.Input<typeof AddPayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.addPayee(actor.userId, input.name)
})

export const renamePayee = Effect.fnUntraced(function* (input: Action.Input<typeof RenamePayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.renamePayee(actor.userId, input.payeeId, input.name)
})

export const recordTransaction = Effect.fnUntraced(function* (input: Action.Input<typeof RecordTransaction>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  const budget = yield* configuration.requireMonth(actor.userId, monthOf(input.date))
  const account = yield* configuration.requireOpenAccount(actor.userId, input.accountId)
  yield* placementChecked(actor.userId, input.placement)

  return yield* transactions.record(
    actor.userId,
    {
      accountId: input.accountId,
      date: input.date,
      amount: input.amount,
      placement: input.placement,
      payeeId: input.payeeId ?? null,
      memo: input.memo ?? Memo.make(""),
      cleared: clearedOf(input.cleared ?? budget.enteredCleared)
    },
    account.onBudget
  )
})

export const scheduleTransaction = Effect.fnUntraced(function* (input: Action.Input<typeof ScheduleTransaction>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, monthOf(input.start))
  const account = yield* configuration.requireOpenAccount(actor.userId, input.accountId)
  yield* placementChecked(actor.userId, input.placement)
  const today = yield* (yield* Today).of(actor.userId)

  return yield* transactions.schedule(
    actor.userId,
    {
      accountId: input.accountId,
      payeeId: input.payeeId ?? null,
      amount: input.amount,
      memo: input.memo ?? Memo.make(""),
      flag: input.flag ?? "none",
      placement: input.placement,
      repeat: input.repeat,
      start: input.start,
      ends: input.ends ?? null
    },
    account.onBudget,
    today
  )
})

export const listScheduled = Effect.fnUntraced(function* (input: Action.Input<typeof ListScheduled>) {
  const actor = yield* Actor
  const transactions = yield* Transactions
  const upcoming = yield* transactions.upcoming(actor.userId)

  return input.accountId === undefined ? upcoming : upcoming.filter((entry) => entry.accountId === input.accountId)
})

export const enterScheduled = Effect.fnUntraced(function* (input: Action.Input<typeof EnterScheduled>) {
  const actor = yield* Actor
  const transactions = yield* Transactions
  const today = yield* (yield* Today).of(actor.userId)

  return yield* transactions.enterNext(actor.userId, input.scheduleId, today)
})

export const reconcileAccount = Effect.fnUntraced(function* (input: Action.Input<typeof ReconcileAccount>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions
  const account = yield* configuration.requireOpenAccount(actor.userId, input.accountId)
  const today = yield* (yield* Today).of(actor.userId)

  return yield* transactions.reconcile(
    actor.userId,
    { accountId: input.accountId, balance: input.balance, adjust: input.adjust ?? false },
    account.onBudget,
    today
  )
})

export const listTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof ListTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.list(actor.userId, {
    accountId: input.accountId ?? null,
    from: input.from ?? null,
    through: input.through ?? null
  })
})

export const deleteTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof DeleteTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.remove(actor.userId, input.transactionIds)
})

const placementChecked = Effect.fnUntraced(function* (userId: UserId, placement: Placement) {
  const configuration = yield* Configuration
  yield* Effect.forEach(categoriesOf(placement), (categoryId) => configuration.requireCategory(userId, categoryId), {
    discard: true
  })
})

export const editTransaction = Effect.fnUntraced(function* (input: Action.Input<typeof EditTransaction>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions
  const { transactionId, ...changes } = input

  const current = yield* transactions.find(actor.userId, transactionId)
  const next = edited(current, changes)
  yield* configuration.requireMonth(actor.userId, monthOf(next.date))
  const account = yield* configuration.requireOpenAccount(actor.userId, next.accountId)
  yield* placementChecked(actor.userId, next.placement)
  const partner = yield* transactions.partner(actor.userId, current.id)
  const partnerOnBudget = yield* Effect.transposeOption(
    Option.map(partner, (side) =>
      configuration.requireOpenAccount(actor.userId, side.accountId).pipe(Effect.map((other) => other.onBudget))
    )
  )

  return yield* transactions.edit(actor.userId, current, changes, account.onBudget, partnerOnBudget)
})

export const clearTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof ClearTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.setCleared(actor.userId, input.transactionIds, input.cleared)
})

export const approveTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof ApproveTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.approve(actor.userId, input.transactionIds)
})

export const flagTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof FlagTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.flag(actor.userId, input.transactionIds, input.flag)
})

type CardLinks = ReadonlyArray<{ readonly card: AccountId; readonly payment: CategoryId }>

const endOf = (account: { readonly id: AccountId; readonly onBudget: boolean }, cards: CardLinks): TransferEnd => {
  const payment = cards.find((link) => link.card === account.id)?.payment

  return { accountId: account.id, onBudget: account.onBudget, ...(payment === undefined ? {} : { payment }) }
}

export const recordTransfer = Effect.fnUntraced(function* (input: Action.Input<typeof RecordTransfer>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, monthOf(input.date))
  const from = yield* configuration.requireOpenAccount(actor.userId, input.from)
  const to = yield* configuration.requireOpenAccount(actor.userId, input.to)
  const cards = yield* transactions.cards(actor.userId)
  const placements = yield* Result.match(
    transferPlacements(endOf(from, cards), endOf(to, cards), input.placement ?? null),
    { onFailure: Effect.fail, onSuccess: Effect.succeed }
  )
  yield* placementChecked(actor.userId, placements.out)
  yield* placementChecked(actor.userId, placements.in)

  return yield* transactions.transfer(actor.userId, {
    date: input.date,
    amount: input.amount,
    memo: input.memo ?? Memo.make(""),
    from: from.id,
    to: to.id,
    placements
  })
})

export type Entry = {
  readonly accountId: AccountId
  readonly date: Day
  readonly payee: string
  readonly placement: Placement
  readonly memo: string
  readonly amount: Milliunits
  readonly flag: Flag
  readonly cleared?: boolean
}

const flagged = Effect.fnUntraced(function* (recorded: Recorded, flag: Flag) {
  if (recorded.flag === flag) return recorded
  yield* flagTransactions({ transactionIds: [recorded.id], flag })

  return { ...recorded, flag }
})

const payeeNamed = Effect.fnUntraced(function* (text: string) {
  const name = text.trim()

  return name === "" ? Option.none() : Option.some((yield* addPayee({ name: Payee.make(name) })).id)
})

export const recordEntry = Effect.fnUntraced(function* (entry: Entry) {
  const payee = yield* payeeNamed(entry.payee)
  const recorded = yield* recordTransaction({
    accountId: entry.accountId,
    date: entry.date,
    amount: entry.amount,
    placement: entry.placement,
    memo: Memo.make(entry.memo.trim()),
    ...Option.match(payee, { onNone: () => ({}), onSome: (payeeId) => ({ payeeId }) }),
    ...(entry.cleared === undefined ? {} : { cleared: entry.cleared })
  })

  return yield* flagged(recorded, entry.flag)
})

export const scheduleEntry = Effect.fnUntraced(function* (entry: Entry, repeat: Repeat) {
  const payee = yield* payeeNamed(entry.payee)

  return yield* scheduleTransaction({
    accountId: entry.accountId,
    start: entry.date,
    amount: entry.amount,
    placement: entry.placement,
    repeat,
    memo: Memo.make(entry.memo.trim()),
    flag: entry.flag,
    ...Option.match(payee, { onNone: () => ({}), onSome: (payeeId) => ({ payeeId }) })
  })
})

export type TransferEntry = {
  readonly accountId: AccountId
  readonly other: AccountId
  readonly date: Day
  readonly memo: string
  readonly amount: Milliunits
  readonly categoryId: CategoryId | null
}

export const transferEntry = Effect.fnUntraced(function* (entry: TransferEntry) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const direction = transferDirection(entry.accountId, entry.other, entry.amount)
  const from = yield* configuration.requireOpenAccount(actor.userId, direction.from)
  const to = yield* configuration.requireOpenAccount(actor.userId, direction.to)
  const placement = transferPlacementFor(
    { accountId: from.id, onBudget: from.onBudget },
    { accountId: to.id, onBudget: to.onBudget },
    entry.categoryId
  )

  const transferred = yield* recordTransfer({
    from: direction.from,
    to: direction.to,
    date: entry.date,
    amount: TransferAmount.make(direction.amount),
    memo: Memo.make(entry.memo.trim()),
    ...(placement === null ? {} : { placement })
  })
  const budget = yield* configuration.setup(actor.userId)
  const entered = direction.from === entry.accountId ? transferred.out : transferred.in
  if (budget.enteredCleared) yield* clearTransactions({ transactionIds: [entered], cleared: true })

  return transferred
})

export const editEntry = Effect.fnUntraced(function* (transactionId: TransactionId, entry: Omit<Entry, "accountId">) {
  const payee = yield* payeeNamed(entry.payee)
  const changed = yield* editTransaction({
    transactionId,
    date: entry.date,
    amount: entry.amount,
    placement: entry.placement,
    memo: Memo.make(entry.memo.trim()),
    payeeId: Option.getOrNull(payee)
  })

  return yield* flagged(changed, entry.flag)
})

export const autoAssign = Effect.fnUntraced(function* (input: Action.Input<typeof AutoAssign>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, input.month)
  const groups = yield* configuration.groups(actor.userId)
  const chosen = groups
    .flatMap((group) => group.categories)
    .filter((category) => input.categoryIds.length === 0 || input.categoryIds.includes(category.id))
  const goals = chosen.map((category) => ({ categoryId: category.id, target: neededIn(category, input.month) }))
  const amounts = autoAssignments(yield* transactions.month(actor.userId, input.month), input.kind, goals)
  yield* transactions.applyAssignments(actor.userId, input.month, amounts)

  return amounts
})
