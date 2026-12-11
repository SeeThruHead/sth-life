import { Array, Context, Effect, Layer, Option } from "effect"
import type { SecureRandom } from "effect/crypto"
import type { Event } from "@sth-life/framework/Live.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import {
  ScheduleNotFound,
  ScheduleNotInFuture,
  dueBetween,
  enteredOn,
  entryOn,
  nextOn,
  startsInFuture,
  upcomingOf
} from "./Schedule.ts"
import type { Schedule, ScheduleDraft, Upcoming } from "./Schedule.ts"
import { UserId } from "../../kernel/Ids.ts"
import type { AccountId, CategoryId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import { addMonths } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import { carriedTo, neededLater } from "./Rollup.ts"
import type { CardLink } from "./Rollup.ts"
import { budgetMonthFrom, monthOf } from "./BudgetMonth.ts"
import type { Assignment } from "./BudgetMonth.ts"
import type { BudgetMonth } from "./BudgetMonth.ts"
import { MoveToItself, heldAhead, sameEnd } from "./Assigning.ts"
import type { Held, MovedAmount } from "./Assigning.ts"
import { events } from "./Events.ts"
import { edited, offBudget, transferEditRefused, unbalanced } from "./Ledger.ts"
import type { AccountMonth, CategoryActivity } from "./Ledger.ts"
import type {
  Budgeted,
  Edit,
  Placement,
  Recorded,
  SplitUnbalanced,
  TrackedNotBudgeted,
  TransferAmount,
  TransferPlacements,
  TransferSideChanged,
  TransferWithinBudget
} from "./Ledger.ts"
import { existingPayee } from "./PayeeMatching.ts"
import { nextPin } from "./QuickEntry.ts"
import type { PayeeIcon, QuickPayee, SiteIcon } from "./QuickEntry.ts"
import {
  Memo,
  Payee,
  PayeeExists,
  PayeeNotFound,
  ReconcileMismatch,
  TransactionNotFound,
  adjustmentFor,
  adjustmentPayee,
  startingPayee,
  balancesOf,
  clearedBalance
} from "./Transaction.ts"
import type { Cleared, Flag, PayeeEntry, Transaction } from "./Transaction.ts"
import { TransactionsRepo } from "./TransactionsRepo.ts"
import type { EntryFilter, Partner, Standing } from "./TransactionsRepo.ts"

export type Move = {
  readonly month: Month
  readonly from: Budgeted
  readonly to: Budgeted
  readonly amount: MovedAmount
}

export type Draft = {
  readonly accountId: AccountId
  readonly date: Day
  readonly payeeId: PayeeId | null
  readonly amount: Milliunits
  readonly memo: Memo
  readonly placement: Placement
  readonly cleared: Cleared
}

export type Transfer = {
  readonly date: Day
  readonly amount: TransferAmount
  readonly memo: Memo
  readonly from: AccountId
  readonly to: AccountId
  readonly placements: TransferPlacements
}

export type Transferred = { readonly out: TransactionId; readonly in: TransactionId }

export type Starting = {
  readonly accountId: AccountId
  readonly onBudget: boolean
  readonly card: boolean
  readonly date: Day
  readonly amount: Milliunits
}

type Refused = PayeeNotFound | SplitUnbalanced | TrackedNotBudgeted

export type MoveAcross = {
  readonly fromMonth: Month
  readonly from: CategoryId
  readonly toMonth: Month
  readonly to: CategoryId
  readonly amount: Milliunits
}

export type Reconciling = { readonly accountId: AccountId; readonly balance: Milliunits; readonly adjust: boolean }

export type Reconciled = { readonly on: Day; readonly adjustment: Recorded | null }

export class Transactions extends Context.Service<
  Transactions,
  {
    assign(userId: UserId, categoryId: CategoryId, month: Month, amount: Milliunits): Effect.Effect<void>
    move(userId: UserId, move: Move): Effect.Effect<void, MoveToItself>
    moveAcross(userId: UserId, move: MoveAcross): Effect.Effect<void, MoveToItself>
    applyAssignments(userId: UserId, month: Month, amounts: ReadonlyArray<Assignment>): Effect.Effect<void>
    payees(userId: UserId): Effect.Effect<ReadonlyArray<PayeeEntry>>
    quickPayees(userId: UserId): Effect.Effect<ReadonlyArray<QuickPayee>>
    siteIcons(userId: UserId): Effect.Effect<ReadonlyArray<SiteIcon>>
    cards(userId: UserId): Effect.Effect<ReadonlyArray<CardLink>>
    pinPayee(userId: UserId, payeeId: PayeeId, position: number | null): Effect.Effect<void, PayeeNotFound>
    unpinPayee(userId: UserId, payeeId: PayeeId): Effect.Effect<void, PayeeNotFound>
    setPayeeIcon(userId: UserId, payeeId: PayeeId, icon: PayeeIcon | null): Effect.Effect<void, PayeeNotFound>
    keepSiteIcon(userId: UserId, icon: SiteIcon): Effect.Effect<void>
    openCard(userId: UserId, accountId: AccountId, paymentCategoryId: CategoryId): Effect.Effect<void>
    addPayee(userId: UserId, name: Payee): Effect.Effect<PayeeEntry>
    renamePayee(userId: UserId, payeeId: PayeeId, name: Payee): Effect.Effect<PayeeEntry, PayeeNotFound | PayeeExists>
    record(userId: UserId, draft: Draft, onBudget: boolean): Effect.Effect<Recorded, Refused>
    find(userId: UserId, id: TransactionId): Effect.Effect<Recorded, TransactionNotFound>
    edit(
      userId: UserId,
      current: Recorded,
      edit: Edit,
      onBudget: boolean,
      partnerOnBudget: Option.Option<boolean>
    ): Effect.Effect<Recorded, Refused | TransferSideChanged | TransferWithinBudget>
    partner(userId: UserId, id: TransactionId): Effect.Effect<Option.Option<Partner>>
    list(userId: UserId, filter: EntryFilter): Effect.Effect<ReadonlyArray<Recorded>>
    remove(userId: UserId, ids: ReadonlyArray<TransactionId>): Effect.Effect<void, TransactionNotFound>
    setCleared(
      userId: UserId,
      ids: ReadonlyArray<TransactionId>,
      cleared: boolean
    ): Effect.Effect<void, TransactionNotFound>
    approve(userId: UserId, ids: ReadonlyArray<TransactionId>): Effect.Effect<void, TransactionNotFound>
    flag(userId: UserId, ids: ReadonlyArray<TransactionId>, flag: Flag): Effect.Effect<void, TransactionNotFound>
    transfer(userId: UserId, transfer: Transfer): Effect.Effect<Transferred>
    startingBalance(userId: UserId, starting: Starting): Effect.Effect<Recorded>
    standing(userId: UserId, month: Month): Effect.Effect<Standing>
    month(userId: UserId, month: Month): Effect.Effect<BudgetMonth>
    ahead(userId: UserId, month: Month): Effect.Effect<ReadonlyArray<Held>>
    register(userId: UserId): Effect.Effect<ReadonlyArray<Transaction>>
    working(userId: UserId, accountId: AccountId): Effect.Effect<Milliunits>
    balances(userId: UserId): Effect.Effect<ReadonlyArray<AccountMonth>>
    activity(userId: UserId): Effect.Effect<ReadonlyArray<CategoryActivity>>
    reconcile(
      userId: UserId,
      reconciling: Reconciling,
      onBudget: boolean,
      today: Day
    ): Effect.Effect<Reconciled, ReconcileMismatch>
    upcoming(userId: UserId): Effect.Effect<ReadonlyArray<Upcoming>>
    schedule(
      userId: UserId,
      draft: ScheduleDraft,
      onBudget: boolean,
      today: Day
    ): Effect.Effect<Schedule, Refused | ScheduleNotInFuture>
    enterDue(userId: UserId, today: Day): Effect.Effect<number>
    enterNext(userId: UserId, scheduleId: ScheduledTransactionId, today: Day): Effect.Effect<Recorded, ScheduleNotFound>
  }
>()("budget/domains/transactions/Transactions") {
  static readonly layerNoDeps: Layer.Layer<Transactions, never, TransactionsRepo | SecureRandom.SecureRandom> =
    Layer.effect(
      Transactions,
      Effect.gen(function* () {
        const repo = yield* TransactionsRepo
        const context = yield* Effect.context<SecureRandom.SecureRandom>()

        const recorded = (userId: UserId, ...changes: ReadonlyArray<Event>) =>
          repo.record(userId, ...changes).pipe(Effect.orDie)

        const assign = Effect.fn("Transactions.assign")(function* (
          userId: UserId,
          categoryId: CategoryId,
          month: Month,
          amount: Milliunits
        ) {
          yield* recorded(userId, events.moneyAssigned({ categoryId, month, amount }))
        })

        const moveAcross = Effect.fn("Transactions.moveAcross")(function* (userId: UserId, change: MoveAcross) {
          const source = yield* month(userId, change.fromMonth)
          const target = yield* month(userId, change.toMonth)
          yield* recorded(
            userId,
            events.assignmentsApplied({
              month: change.fromMonth,
              amounts: [
                { categoryId: change.from, amount: milliunits(monthOf(source, change.from).assigned - change.amount) }
              ]
            }),
            events.assignmentsApplied({
              month: change.toMonth,
              amounts: [
                { categoryId: change.to, amount: milliunits(monthOf(target, change.to).assigned + change.amount) }
              ]
            })
          )
        })

        const applyAssignments = Effect.fn("Transactions.applyAssignments")(function* (
          userId: UserId,
          month: Month,
          amounts: ReadonlyArray<Assignment>
        ) {
          if (amounts.length === 0) return
          yield* recorded(userId, events.assignmentsApplied({ month, amounts }))
        })

        const move = Effect.fn("Transactions.move")(function* (userId: UserId, change: Move) {
          if (sameEnd(change.from, change.to)) return yield* new MoveToItself()
          yield* recorded(userId, events.moneyMoved(change))
        })

        const payees = Effect.fn("Transactions.payees")(function* (userId: UserId) {
          return yield* repo.payees(userId).pipe(Effect.orDie)
        })

        const findPayee = Effect.fnUntraced(function* (userId: UserId, payeeId: PayeeId) {
          const all = yield* payees(userId)

          return yield* Effect.fromOption(
            Array.findFirst(all, (payee) => payee.id === payeeId),
            () => new PayeeNotFound({ payeeId })
          )
        })

        const addPayee = Effect.fn("Transactions.addPayee")(function* (userId: UserId, name: Payee) {
          const all = yield* payees(userId)
          const same = existingPayee(all, name, null)

          if (Option.isSome(same)) return same.value
          const id = yield* newId(PayeeId)
          yield* recorded(userId, events.payeeAdded({ id, name }))

          return { id, name }
        }, Effect.provideContext(context))

        const renamePayee = Effect.fn("Transactions.renamePayee")(function* (
          userId: UserId,
          payeeId: PayeeId,
          name: Payee
        ) {
          yield* findPayee(userId, payeeId)
          const known = yield* payees(userId)
          const same = existingPayee(known, name, payeeId)

          if (Option.isSome(same)) return yield* new PayeeExists({ payeeId: same.value.id })
          yield* recorded(userId, events.payeeRenamed({ id: payeeId, name }))

          return { id: payeeId, name }
        })

        const quickPayees = Effect.fn("Transactions.quickPayees")(function* (userId: UserId) {
          return yield* repo.quickPayees(userId).pipe(Effect.orDie)
        })

        const cards = Effect.fn("Transactions.cards")(function* (userId: UserId) {
          return yield* repo.cards(userId).pipe(Effect.orDie)
        })

        const siteIcons = Effect.fn("Transactions.siteIcons")(function* (userId: UserId) {
          return yield* repo.siteIcons(userId).pipe(Effect.orDie)
        })

        const pinPayee = Effect.fn("Transactions.pinPayee")(function* (
          userId: UserId,
          payeeId: PayeeId,
          position: number | null
        ) {
          yield* findPayee(userId, payeeId)
          const at = position ?? (yield* Effect.map(quickPayees(userId), nextPin))
          yield* recorded(userId, events.payeePinned({ id: payeeId, position: at }))
        })

        const unpinPayee = Effect.fn("Transactions.unpinPayee")(function* (userId: UserId, payeeId: PayeeId) {
          yield* findPayee(userId, payeeId)
          yield* recorded(userId, events.payeeUnpinned({ id: payeeId }))
        })

        const setPayeeIcon = Effect.fn("Transactions.setPayeeIcon")(function* (
          userId: UserId,
          payeeId: PayeeId,
          icon: PayeeIcon | null
        ) {
          yield* findPayee(userId, payeeId)
          yield* recorded(userId, events.payeeIconSet({ id: payeeId, icon }))
        })

        const keepSiteIcon = Effect.fn("Transactions.keepSiteIcon")(function* (userId: UserId, icon: SiteIcon) {
          yield* recorded(userId, events.siteIconFetched(icon))
        })

        const openCard = Effect.fn("Transactions.openCard")(function* (
          userId: UserId,
          accountId: AccountId,
          paymentCategoryId: CategoryId
        ) {
          yield* recorded(userId, events.cardOpened({ accountId, paymentCategoryId }))
        })

        const allowed = Effect.fnUntraced(function* (userId: UserId, transaction: Recorded, onBudget: boolean) {
          const tracked = offBudget(transaction.accountId, onBudget, transaction.placement)

          if (Option.isSome(tracked)) return yield* tracked.value

          if (transaction.payeeId !== null) yield* findPayee(userId, transaction.payeeId)
          const problem = unbalanced(transaction.placement, transaction.amount)

          if (Option.isSome(problem)) return yield* problem.value
        })

        const record = Effect.fn("Transactions.record")(function* (userId: UserId, draft: Draft, onBudget: boolean) {
          const transaction: Recorded = {
            ...draft,
            id: yield* newId(TransactionId),
            flag: "none",
            approved: true,
            externalId: null
          }

          yield* allowed(userId, transaction, onBudget)
          yield* recorded(userId, events.transactionRecorded({ transaction }))

          return transaction
        }, Effect.provideContext(context))

        const find = Effect.fn("Transactions.find")(function* (userId: UserId, id: TransactionId) {
          const entry = yield* repo.entry(userId, id).pipe(Effect.orDie)

          return yield* Effect.fromOption(entry, () => new TransactionNotFound({ transactionId: id }))
        })

        const edit = Effect.fn("Transactions.edit")(function* (
          userId: UserId,
          current: Recorded,
          changes: Edit,
          onBudget: boolean,
          partnerOnBudget: Option.Option<boolean>
        ) {
          const next = edited(current, changes)

          const transfer = Option.flatMap(partnerOnBudget, (partnerBudget) =>
            transferEditRefused(current, next, partnerBudget, onBudget)
          )

          if (Option.isSome(transfer)) return yield* transfer.value
          yield* allowed(userId, next, onBudget)
          yield* recorded(userId, events.transactionEdited({ id: current.id, changes }))

          return next
        })

        const partner = Effect.fn("Transactions.partner")(function* (userId: UserId, id: TransactionId) {
          return yield* repo.partner(userId, id).pipe(Effect.orDie)
        })

        const list = Effect.fn("Transactions.list")(function* (userId: UserId, filter: EntryFilter) {
          return yield* repo.entries(userId, filter).pipe(Effect.orDie)
        })

        const requireAll = Effect.fnUntraced(function* (userId: UserId, ids: ReadonlyArray<TransactionId>) {
          yield* Effect.forEach(ids, (id) => find(userId, id), { discard: true })
        })

        const remove = Effect.fn("Transactions.remove")(function* (userId: UserId, ids: ReadonlyArray<TransactionId>) {
          yield* requireAll(userId, ids)
          yield* recorded(userId, events.transactionDeleted({ ids }))
        })

        const setCleared = Effect.fn("Transactions.setCleared")(function* (
          userId: UserId,
          ids: ReadonlyArray<TransactionId>,
          cleared: boolean
        ) {
          yield* requireAll(userId, ids)
          yield* recorded(userId, cleared ? events.transactionCleared({ ids }) : events.transactionUncleared({ ids }))
        })

        const approve = Effect.fn("Transactions.approve")(function* (
          userId: UserId,
          ids: ReadonlyArray<TransactionId>
        ) {
          yield* requireAll(userId, ids)
          yield* recorded(userId, events.transactionApproved({ ids }))
        })

        const flag = Effect.fn("Transactions.flag")(function* (
          userId: UserId,
          ids: ReadonlyArray<TransactionId>,
          chosen: Flag
        ) {
          yield* requireAll(userId, ids)
          yield* recorded(userId, events.transactionFlagged({ ids, flag: chosen }))
        })

        const transfer = Effect.fn("Transactions.transfer")(function* (userId: UserId, change: Transfer) {
          const out = yield* newId(TransactionId)
          const into = yield* newId(TransactionId)
          yield* recorded(
            userId,
            events.transferRecorded({
              date: change.date,
              amount: change.amount,
              memo: change.memo,
              out: { id: out, accountId: change.from, placement: change.placements.out },
              in: { id: into, accountId: change.to, placement: change.placements.in }
            })
          )

          return { out, in: into }
        }, Effect.provideContext(context))

        const standing = Effect.fn("Transactions.standing")(function* (userId: UserId, month: Month) {
          return yield* repo.standing(userId, month).pipe(Effect.orDie)
        })

        const month = Effect.fn("Transactions.month")(function* (userId: UserId, at: Month) {
          const before = addMonths(at, -1)
          const currentRollup = yield* repo.rollup(userId, at)
          const current = Option.map(currentRollup, (latest) => carriedTo(latest, at))
          const previousRollup = yield* repo.rollup(userId, before)
          const previous = Option.map(previousRollup, (latest) => carriedTo(latest, before))
          const spent = yield* repo.spending(userId, at)
          const later = yield* repo.readyAfter(userId, at)
          const own = Option.match(current, { onNone: () => 0, onSome: (rolled) => rolled.readyToAssign })

          return budgetMonthFrom(
            at,
            Option.getOrUndefined(current),
            Option.getOrUndefined(previous),
            spent,
            neededLater(own, later)
          )
        }, Effect.orDie)

        const ahead = Effect.fn("Transactions.ahead")(function* (userId: UserId, at: Month) {
          const aheadRows = yield* repo.ahead(userId, at)

          return heldAhead(aheadRows)
        }, Effect.orDie)

        const startingBalance = Effect.fn("Transactions.startingBalance")(function* (
          userId: UserId,
          starting: Starting
        ) {
          const name = Payee.make(startingPayee)
          const known = yield* payees(userId)
          const found = existingPayee(known, name, null)
          const payeeId = Option.isSome(found) ? found.value.id : yield* newId(PayeeId)

          const transaction: Recorded = {
            id: yield* newId(TransactionId),
            accountId: starting.accountId,
            date: starting.date,
            payeeId,
            amount: starting.amount,
            memo: Memo.make(""),
            flag: "none",
            cleared: "cleared",
            approved: true,
            externalId: null,
            placement: starting.onBudget && !starting.card ? { _tag: "ReadyToAssign" } : { _tag: "None" }
          }

          yield* recorded(
            userId,
            ...(Option.isSome(found) ? [] : [events.payeeAdded({ id: payeeId, name })]),
            events.transactionRecorded({ transaction })
          )

          return transaction
        }, Effect.provideContext(context))

        const register = Effect.fn("Transactions.register")(function* (userId: UserId) {
          return yield* repo.register(userId).pipe(Effect.orDie)
        })

        const balances = Effect.fn("Transactions.balances")(function* (userId: UserId) {
          return yield* repo.balances(userId).pipe(Effect.orDie)
        })

        const activity = Effect.fn("Transactions.activity")(function* (userId: UserId) {
          return yield* repo.activity(userId).pipe(Effect.orDie)
        })

        const working = Effect.fn("Transactions.working")(function* (userId: UserId, accountId: AccountId) {
          const entries = yield* register(userId)

          return balancesOf(entries, accountId).working
        })

        const upcoming = Effect.fn("Transactions.upcoming")(function* (userId: UserId) {
          const schedules = yield* repo.schedules(userId).pipe(Effect.orDie)

          return upcomingOf(schedules)
        })

        const schedule = Effect.fn("Transactions.schedule")(function* (
          userId: UserId,
          draft: ScheduleDraft,
          onBudget: boolean,
          today: Day
        ) {
          if (!startsInFuture(draft.start, today)) return yield* new ScheduleNotInFuture({ start: draft.start })
          const saved: Schedule = { ...draft, id: yield* newId(ScheduledTransactionId) }
          const transactionId = yield* newId(TransactionId)
          const asTransaction = entryOn(saved, saved.start, transactionId, saved.start).transaction
          yield* allowed(userId, asTransaction, onBudget)
          yield* recorded(userId, events.scheduleSaved({ schedule: saved }))

          return saved
        }, Effect.provideContext(context))

        const enterDue = Effect.fn("Transactions.enterDue")(function* (userId: UserId, today: Day) {
          const stored = yield* repo.schedules(userId).pipe(Effect.orDie)

          const due = stored.flatMap(({ schedule: saved, lastEntered }) =>
            dueBetween(saved, lastEntered, today).map((on) => ({ saved, on }))
          )

          const entries = yield* Effect.forEach(due, ({ saved, on }) =>
            Effect.map(newId(TransactionId), (id) => entryOn(saved, on, id, on))
          )

          if (entries.length === 0) return 0
          yield* recorded(userId, ...entries.map((entry) => events.scheduledEntered(entry)))

          return entries.length
        }, Effect.provideContext(context))

        const enterNext = Effect.fn("Transactions.enterNext")(function* (
          userId: UserId,
          scheduleId: ScheduledTransactionId,
          today: Day
        ) {
          const missing = () => new ScheduleNotFound({ scheduleId })
          const schedules = yield* repo.schedules(userId).pipe(Effect.orDie)

          const stored = yield* Effect.fromOption(
            Array.findFirst(schedules, (entry) => entry.schedule.id === scheduleId),
            missing
          )

          const next = yield* Effect.fromOption(
            Option.fromNullishOr(nextOn(stored.schedule, stored.lastEntered)),
            missing
          )

          const transactionId = yield* newId(TransactionId)
          const entry = entryOn(stored.schedule, next, transactionId, enteredOn(next, today))
          yield* recorded(
            userId,
            events.scheduledEntered(entry),
            events.transactionApproved({ ids: [entry.transaction.id] })
          )

          return { ...entry.transaction, approved: true }
        }, Effect.provideContext(context))

        const reconcile = Effect.fn("Transactions.reconcile")(function* (
          userId: UserId,
          reconciling: Reconciling,
          onBudget: boolean,
          today: Day
        ) {
          const entries = yield* list(userId, { accountId: reconciling.accountId, from: null, through: today })
          const difference = adjustmentFor(clearedBalance(entries), reconciling.balance)

          if (difference !== 0 && !reconciling.adjust) return yield* new ReconcileMismatch({ difference })

          const adjustment: Recorded | null =
            difference === 0
              ? null
              : {
                  id: yield* newId(TransactionId),
                  accountId: reconciling.accountId,
                  date: today,
                  payeeId: (yield* addPayee(userId, Payee.make(adjustmentPayee))).id,
                  amount: difference,
                  memo: Memo.make(""),
                  flag: "none",
                  cleared: "reconciled",
                  approved: true,
                  externalId: null,
                  placement: onBudget ? { _tag: "ReadyToAssign" } : { _tag: "None" }
                }

          yield* recorded(
            userId,
            events.accountReconciled({
              accountId: reconciling.accountId,
              on: today,
              balance: reconciling.balance,
              adjustment
            })
          )

          return { on: today, adjustment }
        }, Effect.provideContext(context))

        return Transactions.of({
          reconcile,
          upcoming,
          schedule,
          enterDue,
          enterNext,
          assign,
          move,
          moveAcross,
          applyAssignments,
          payees,
          quickPayees,
          siteIcons,
          cards,
          pinPayee,
          unpinPayee,
          setPayeeIcon,
          keepSiteIcon,
          openCard,
          addPayee,
          renamePayee,
          record,
          find,
          edit,
          partner,
          list,
          remove,
          setCleared,
          approve,
          flag,
          transfer,
          standing,
          startingBalance,
          month,
          ahead,
          register,
          working,
          balances,
          activity
        })
      })
    )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TransactionsRepo.layer))
}
