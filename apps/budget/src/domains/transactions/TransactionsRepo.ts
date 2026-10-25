import { Array, Context, Effect, Layer, Option, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { ExternalId, Placement } from "./Ledger.ts"
import type { Recorded } from "./Ledger.ts"
import { Cleared, Flag, Memo, Payee } from "./Transaction.ts"
import type { PayeeEntry } from "./Transaction.ts"

export class TransactionsRepoError extends Schema.TaggedError<
  TransactionsRepoError,
  { readonly brand: unique symbol }
>()("TransactionsRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError((cause: LiveError) => new TransactionsRepoError({ cause }))

const PayeeRows = Schema.Array(Schema.Struct({ id: PayeeId, name: Payee }))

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
    entries(userId: UserId, filter: EntryFilter): Effect.Effect<ReadonlyArray<Recorded>, TransactionsRepoError>
    entry(userId: UserId, id: TransactionId): Effect.Effect<Option.Option<Recorded>, TransactionsRepoError>
    partner(userId: UserId, id: TransactionId): Effect.Effect<Option.Option<Partner>, TransactionsRepoError>
  }
>()("budget/domains/transactions/TransactionsRepo") {
  static readonly layer: Layer.Layer<TransactionsRepo, never, Stores> = Layer.effect(
    TransactionsRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const record = Effect.fn("TransactionsRepo.record")(
        function* (userId: UserId, ...changes: ReadonlyArray<Event>) {
          const store = yield* storeOf(userId)

          yield* commit(store, ...changes)
        },
        repoError,
        Effect.provideContext(context)
      )

      const payees = Effect.fn("TransactionsRepo.payees")(
        function* (userId: UserId) {
          const store = yield* storeOf(userId)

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

      const entries = Effect.fn("TransactionsRepo.entries")(
        function* (userId: UserId, filter: EntryFilter) {
          const store = yield* storeOf(userId)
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
          const store = yield* storeOf(userId)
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
          const store = yield* storeOf(userId)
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

      return TransactionsRepo.of({ record, payees, entries, entry, partner })
    })
  )
}
