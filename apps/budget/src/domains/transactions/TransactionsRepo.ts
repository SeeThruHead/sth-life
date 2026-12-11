import { Array, Context, Effect, Layer, Option, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { ExternalId, Placement } from "./Ledger.ts"
import type { AccountMonth, CategoryActivity, Recorded } from "./Ledger.ts"
import { Cleared, Flag, Memo, Payee } from "./Transaction.ts"
import type { PayeeEntry, Transaction } from "./Transaction.ts"
import { PayeeIcon, SiteIcon } from "./QuickEntry.ts"
import type { QuickPayee } from "./QuickEntry.ts"
import { fromStored } from "./Rollup.ts"
import type { CardLink, MonthRollup } from "./Rollup.ts"
import type { Spending } from "./BudgetMonth.ts"
import type { LaterLine } from "./Assigning.ts"
import { assignmentOf } from "./Register.ts"
import { Schedule } from "./Schedule.ts"
import type { StoredSchedule } from "./Schedule.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export class TransactionsRepoError extends Schema.TaggedError<
  TransactionsRepoError,
  { readonly brand: unique symbol }
>()("TransactionsRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError((cause: LiveError) => new TransactionsRepoError({ cause }))

const PayeeRows = Schema.Array(Schema.Struct({ id: PayeeId, name: Payee }))

const QuickRows = Schema.Array(
  Schema.Struct({
    id: PayeeId,
    name: Payee,
    pinned: Schema.NullOr(Schema.Finite),
    icon: Schema.NullOr(Schema.fromJsonString(PayeeIcon))
  })
)

const SiteRows = Schema.Array(SiteIcon)

const LaterRows = Schema.Array(Schema.Struct({ ready: Milliunits }))

const AheadRows = Schema.Array(
  Schema.Struct({ month: Month, category_id: CategoryId, assigned: Milliunits, available: Milliunits })
)

const CardRows = Schema.Array(Schema.Struct({ account_id: AccountId, payment_category: CategoryId }))

const EntryRows = Schema.Array(
  Schema.Struct({
    id: TransactionId,
    account_id: AccountId,
    date: Day,
    payee_id: Schema.NullOr(PayeeId),
    amount: Milliunits,
    memo: Memo,
    flag: Flag,
    cleared: Cleared,
    approved: Schema.Literals([0, 1]),
    external_id: Schema.NullOr(ExternalId),
    placement: Schema.fromJsonString(Placement)
  })
)

const PartnerRows = Schema.Array(Schema.Struct({ id: TransactionId, account_id: AccountId }))

export type Partner = { readonly id: TransactionId; readonly accountId: AccountId }

const columns = "id, account_id, date, payee_id, amount, memo, flag, cleared, approved, external_id, placement"

const recordedOf = (row: (typeof EntryRows.Type)[number]): Recorded => ({
  id: row.id,
  accountId: row.account_id,
  date: row.date,
  payeeId: row.payee_id,
  amount: row.amount,
  memo: row.memo,
  flag: row.flag,
  cleared: row.cleared,
  approved: row.approved === 1,
  externalId: row.external_id,
  placement: row.placement
})

const ActivityRows = Schema.Array(Schema.Struct({ category_id: CategoryId, month: Month, activity: Milliunits }))

const AccountMonthRows = Schema.Array(
  Schema.Struct({ account_id: AccountId, month: Month, cleared: Milliunits, working: Milliunits })
)

const AccountStandingRows = Schema.Array(
  Schema.Struct({ account_id: AccountId, cleared: Milliunits, working: Milliunits })
)

const CategoryStandingRows = Schema.Array(
  Schema.Struct({
    category_id: CategoryId,
    month: Month,
    assigned: Milliunits,
    activity: Milliunits,
    available: Milliunits
  })
)

const ReadyRows = Schema.Array(Schema.Struct({ month: Month, ready: Milliunits }))

const MonthRows = Schema.Array(
  Schema.Struct({
    month: Month,
    inflows: Milliunits,
    assigned: Milliunits,
    overspent: Milliunits,
    ready_carried: Milliunits,
    ready: Milliunits
  })
)

const RollupRows = Schema.Array(
  Schema.Struct({
    category_id: CategoryId,
    assigned: Milliunits,
    activity: Milliunits,
    carried: Milliunits,
    available: Milliunits,
    credit_overspent: Milliunits
  })
)

const SpendingRows = Schema.Array(Schema.Struct({ category_id: CategoryId, payee: Schema.String, amount: Milliunits }))

const RegisterRows = Schema.Array(
  Schema.Struct({
    id: TransactionId,
    account_id: AccountId,
    date: Day,
    payee: Payee,
    amount: Milliunits,
    memo: Memo,
    flag: Flag,
    cleared: Cleared,
    placement: Schema.fromJsonString(Placement),
    transfer_account: Schema.NullOr(AccountId)
  })
)

const ScheduleRows = Schema.Array(
  Schema.Struct({ data: Schema.fromJsonString(Schedule), payee: Payee, last_entered: Schema.NullOr(Day) })
)

export type AccountStanding = {
  readonly accountId: AccountId
  readonly cleared: Milliunits
  readonly working: Milliunits
}

export type CategoryStanding = {
  readonly categoryId: CategoryId
  readonly month: Month
  readonly assigned: Milliunits
  readonly activity: Milliunits
  readonly available: Milliunits
}

export type Standing = {
  readonly accounts: ReadonlyArray<AccountStanding>
  readonly categories: ReadonlyArray<CategoryStanding>
  readonly ready: Option.Option<{ readonly month: Month; readonly ready: Milliunits }>
}

export type EntryFilter = {
  readonly accountId: AccountId | null
  readonly from: Day | null
  readonly through: Day | null
}

export class TransactionsRepo extends Context.Service<
  TransactionsRepo,
  {
    record(userId: UserId, ...changes: ReadonlyArray<Event>): Effect.Effect<void, TransactionsRepoError>
    payees(userId: UserId): Effect.Effect<ReadonlyArray<PayeeEntry>, TransactionsRepoError>
    quickPayees(userId: UserId): Effect.Effect<ReadonlyArray<QuickPayee>, TransactionsRepoError>
    siteIcons(userId: UserId): Effect.Effect<ReadonlyArray<SiteIcon>, TransactionsRepoError>
    cards(userId: UserId): Effect.Effect<ReadonlyArray<CardLink>, TransactionsRepoError>
    readyAfter(userId: UserId, month: Month): Effect.Effect<ReadonlyArray<Milliunits>, TransactionsRepoError>
    ahead(userId: UserId, month: Month): Effect.Effect<ReadonlyArray<LaterLine>, TransactionsRepoError>
    entries(userId: UserId, filter: EntryFilter): Effect.Effect<ReadonlyArray<Recorded>, TransactionsRepoError>
    entry(userId: UserId, id: TransactionId): Effect.Effect<Option.Option<Recorded>, TransactionsRepoError>
    partner(userId: UserId, id: TransactionId): Effect.Effect<Option.Option<Partner>, TransactionsRepoError>
    standing(userId: UserId, month: Month): Effect.Effect<Standing, TransactionsRepoError>
    rollup(userId: UserId, month: Month): Effect.Effect<Option.Option<MonthRollup>, TransactionsRepoError>
    spending(userId: UserId, month: Month): Effect.Effect<ReadonlyArray<Spending>, TransactionsRepoError>
    register(userId: UserId): Effect.Effect<ReadonlyArray<Transaction>, TransactionsRepoError>
    balances(userId: UserId): Effect.Effect<ReadonlyArray<AccountMonth>, TransactionsRepoError>
    activity(userId: UserId): Effect.Effect<ReadonlyArray<CategoryActivity>, TransactionsRepoError>
    schedules(userId: UserId): Effect.Effect<ReadonlyArray<StoredSchedule>, TransactionsRepoError>
  }
>()("budget/domains/transactions/TransactionsRepo") {
  static readonly layer: Layer.Layer<TransactionsRepo, never, Stores> = Layer.effect(
    TransactionsRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const record = Effect.fn("TransactionsRepo.record")(
        function* (userId: UserId, ...changes: ReadonlyArray<Event>) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, ...changes)
        },
        repoError,
        Effect.provideContext(context)
      )

      const payees = Effect.fn("TransactionsRepo.payees")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          return yield* read(
            store,
            "SELECT id, name FROM transactions_payees WHERE merged_into IS NULL ORDER BY name COLLATE NOCASE",
            {},
            PayeeRows
          )
        },
        repoError,
        Effect.provideContext(context)
      )

      const quickPayees = Effect.fn("TransactionsRepo.quickPayees")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          return yield* read(
            store,
            "SELECT id, name, pinned, icon FROM transactions_payees WHERE merged_into IS NULL ORDER BY name COLLATE NOCASE",
            {},
            QuickRows
          )
        },
        repoError,
        Effect.provideContext(context)
      )

      const readyAfter = Effect.fn("TransactionsRepo.readyAfter")(
        function* (userId: UserId, month: Month) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT ready FROM transactions_months WHERE month > $month ORDER BY month",
            { month },
            LaterRows
          )

          return rows.map((row) => row.ready)
        },
        repoError,
        Effect.provideContext(context)
      )

      const ahead = Effect.fn("TransactionsRepo.ahead")(
        function* (userId: UserId, month: Month) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT month, category_id, assigned, available FROM transactions_category_months WHERE month > $month ORDER BY month, rowid",
            { month },
            AheadRows
          )

          return rows.map((row) => ({
            month: row.month,
            categoryId: row.category_id,
            assigned: row.assigned,
            available: row.available
          }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const cards = Effect.fn("TransactionsRepo.cards")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT account_id, payment_category FROM transactions_cards ORDER BY rowid",
            {},
            CardRows
          )

          return rows.map((row) => ({ card: row.account_id, payment: row.payment_category }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const siteIcons = Effect.fn("TransactionsRepo.siteIcons")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          return yield* read(store, "SELECT domain, image FROM transactions_site_icons ORDER BY domain", {}, SiteRows)
        },
        repoError,
        Effect.provideContext(context)
      )

      const entries = Effect.fn("TransactionsRepo.entries")(
        function* (userId: UserId, filter: EntryFilter) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            `SELECT ${columns} FROM transactions_entries WHERE ($account IS NULL OR account_id = $account) AND ($from IS NULL OR date >= $from) AND ($through IS NULL OR date <= $through) ORDER BY date, rowid`,
            { account: filter.accountId, from: filter.from, through: filter.through },
            EntryRows
          )

          return rows.map(recordedOf)
        },
        repoError,
        Effect.provideContext(context)
      )

      const partner = Effect.fn("TransactionsRepo.partner")(
        function* (userId: UserId, id: TransactionId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT partner.id, partner.account_id FROM transactions_entries side JOIN transactions_entries partner ON partner.id = side.transfer_id WHERE side.id = $id",
            { id },
            PartnerRows
          )

          return Option.map(Array.head(rows), (row) => ({ id: row.id, accountId: row.account_id }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const entry = Effect.fn("TransactionsRepo.entry")(
        function* (userId: UserId, id: TransactionId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            `SELECT ${columns} FROM transactions_entries WHERE id = $id`,
            { id },
            EntryRows
          )

          return Option.map(Array.head(rows), recordedOf)
        },
        repoError,
        Effect.provideContext(context)
      )

      const standing = Effect.fn("TransactionsRepo.standing")(
        function* (userId: UserId, month: Month) {
          const store = yield* storeOf(ownStore(userId))

          const accounts = yield* read(
            store,
            "SELECT account_id, cleared, working FROM transactions_account_months a WHERE month = (SELECT max(month) FROM transactions_account_months b WHERE b.account_id = a.account_id AND b.month <= $month)",
            { month },
            AccountStandingRows
          )

          const categories = yield* read(
            store,
            "SELECT category_id, month, assigned, activity, available FROM transactions_category_months c WHERE month = (SELECT max(month) FROM transactions_category_months d WHERE d.category_id = c.category_id AND d.month <= $month)",
            { month },
            CategoryStandingRows
          )

          const ready = yield* read(
            store,
            "SELECT month, ready FROM transactions_months WHERE month <= $month ORDER BY month DESC LIMIT 1",
            { month },
            ReadyRows
          )

          return {
            accounts: accounts.map((row) => ({
              accountId: row.account_id,
              cleared: row.cleared,
              working: row.working
            })),
            categories: categories.map((row) => ({
              categoryId: row.category_id,
              month: row.month,
              assigned: row.assigned,
              activity: row.activity,
              available: row.available
            })),
            ready: Array.head(ready)
          }
        },
        repoError,
        Effect.provideContext(context)
      )

      const rollup = Effect.fn("TransactionsRepo.rollup")(
        function* (userId: UserId, month: Month) {
          const store = yield* storeOf(ownStore(userId))

          const months = yield* read(
            store,
            "SELECT month, inflows, assigned, overspent, ready_carried, ready FROM transactions_months WHERE month = (SELECT max(month) FROM transactions_months WHERE month <= $month)",
            { month },
            MonthRows
          )

          const categories = yield* read(
            store,
            "SELECT category_id, assigned, activity, carried, available, credit_overspent FROM transactions_category_months WHERE month = (SELECT max(month) FROM transactions_months WHERE month <= $month)",
            { month },
            RollupRows
          )

          return Option.map(Array.head(months), (row) => ({
            month: row.month,
            inflows: row.inflows,
            assigned: row.assigned,
            overspent: row.overspent,
            readyCarried: row.ready_carried,
            readyToAssign: row.ready,
            categories: categories.map((line) =>
              fromStored({
                categoryId: line.category_id,
                assigned: line.assigned,
                activity: line.activity,
                carried: line.carried,
                available: line.available,
                creditOverspent: line.credit_overspent
              })
            )
          }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const spending = Effect.fn("TransactionsRepo.spending")(
        function* (userId: UserId, month: Month) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT l.category_id, coalesce(p.name, '') AS payee, l.amount FROM transactions_lines l JOIN transactions_entries e ON e.id = l.transaction_id LEFT JOIN transactions_payees p ON p.id = e.payee_id WHERE l.month = $month AND l.category_id IS NOT NULL ORDER BY e.date, e.rowid",
            { month },
            SpendingRows
          )

          return rows.map((row) => ({ categoryId: row.category_id, payee: row.payee, amount: row.amount }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const balances = Effect.fn("TransactionsRepo.balances")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT account_id, month, cleared, working FROM transactions_account_months ORDER BY account_id, month",
            {},
            AccountMonthRows
          )

          return rows.map((row) => ({
            accountId: row.account_id,
            month: row.month,
            cleared: row.cleared,
            working: row.working
          }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const activity = Effect.fn("TransactionsRepo.activity")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT category_id, month, activity FROM transactions_category_months WHERE activity != 0 ORDER BY month, category_id",
            {},
            ActivityRows
          )

          return rows.map((row) => ({ month: row.month, key: row.category_id, amount: row.activity }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const register = Effect.fn("TransactionsRepo.register")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT e.id, e.account_id, e.date, coalesce(p.name, '') AS payee, e.amount, e.memo, e.flag, e.cleared, e.placement, partner.account_id AS transfer_account FROM transactions_entries e LEFT JOIN transactions_payees p ON p.id = e.payee_id LEFT JOIN transactions_entries partner ON partner.id = e.transfer_id ORDER BY e.date, e.rowid",
            {},
            RegisterRows
          )

          return rows.map((row) => ({
            id: row.id,
            accountId: row.account_id,
            date: row.date,
            payee: row.payee,
            assignment: assignmentOf(row.placement, row.transfer_account),
            memo: row.memo,
            amount: row.amount,
            cleared: row.cleared,
            flag: row.flag
          }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const schedules = Effect.fn("TransactionsRepo.schedules")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const rows = yield* read(
            store,
            "SELECT s.data, coalesce(p.name, '') AS payee, (SELECT max(e.\"on\") FROM transactions_schedule_entries e WHERE e.schedule_id = s.id) AS last_entered FROM transactions_schedules s LEFT JOIN transactions_payees p ON p.id = json_extract(s.data, '$.payeeId') WHERE s.removed = 0 ORDER BY s.rowid",
            {},
            ScheduleRows
          )

          return rows.map((row) => ({ schedule: row.data, payee: row.payee, lastEntered: row.last_entered }))
        },
        repoError,
        Effect.provideContext(context)
      )

      return TransactionsRepo.of({
        record,
        payees,
        quickPayees,
        siteIcons,
        cards,
        readyAfter,
        ahead,
        entries,
        entry,
        partner,
        standing,
        rollup,
        spending,
        register,
        balances,
        activity,
        schedules
      })
    })
  )
}
