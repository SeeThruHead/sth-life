import { Events, State } from "@livestore/livestore"
import type { MaterializerContextQuery } from "@livestore/livestore"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths, monthOf } from "../../kernel/Month.ts"
import { Budgeted, Placement, Recorded, accountsRecalculated, linesOf, recalculated, redirected } from "./Ledger.ts"
import type { AccountLine, AccountMonth, Assigned, Line } from "./Ledger.ts"
import type { CardLink } from "./Rollup.ts"
import { fromStored } from "./Rollup.ts"
import type { MonthRollup } from "./Rollup.ts"
import { PayeeIcon, Domain, SiteImage } from "./QuickEntry.ts"
import { Schedule } from "./Schedule.ts"
import { Flag, Memo, Payee } from "./Transaction.ts"

const { integer, real, text } = State.SQLite

export const tables = {
  entries: State.SQLite.table({
    name: "transactions_entries",
    columns: {
      id: text({ primaryKey: true }),
      account_id: text(),
      date: text(),
      month: text(),
      payee_id: text({ nullable: true }),
      amount: integer(),
      memo: text(),
      flag: text(),
      cleared: text(),
      approved: integer(),
      external_id: text({ nullable: true }),
      placement: text(),
      transfer_id: text({ nullable: true })
    }
  }),
  lines: State.SQLite.table({
    name: "transactions_lines",
    columns: {
      id: text({ primaryKey: true }),
      transaction_id: text(),
      month: text(),
      category_id: text({ nullable: true }),
      amount: integer()
    }
  }),
  assigned: State.SQLite.table({
    name: "transactions_assigned",
    columns: { id: text({ primaryKey: true }), month: text(), category_id: text(), amount: integer() }
  }),
  categoryMonths: State.SQLite.table({
    name: "transactions_category_months",
    columns: {
      id: text({ primaryKey: true }),
      month: text(),
      category_id: text(),
      assigned: integer(),
      activity: integer(),
      carried: integer(),
      available: integer(),
      credit_overspent: integer({ default: 0 })
    }
  }),
  months: State.SQLite.table({
    name: "transactions_months",
    columns: {
      month: text({ primaryKey: true }),
      inflows: integer(),
      assigned: integer(),
      overspent: integer(),
      ready_carried: integer(),
      ready: integer()
    }
  }),
  payees: State.SQLite.table({
    name: "transactions_payees",
    columns: {
      id: text({ primaryKey: true }),
      name: text(),
      merged_into: text({ nullable: true }),
      pinned: real({ nullable: true }),
      icon: text({ nullable: true })
    }
  }),
  cards: State.SQLite.table({
    name: "transactions_cards",
    columns: { account_id: text({ primaryKey: true }), payment_category: text() }
  }),
  siteIcons: State.SQLite.table({
    name: "transactions_site_icons",
    columns: { domain: text({ primaryKey: true }), image: text() }
  }),
  merged: State.SQLite.table({
    name: "transactions_merged_categories",
    columns: { id: text({ primaryKey: true }), into: text() }
  }),
  accountMonths: State.SQLite.table({
    name: "transactions_account_months",
    columns: {
      id: text({ primaryKey: true }),
      account_id: text(),
      month: text(),
      cleared: integer(),
      working: integer()
    }
  }),
  schedules: State.SQLite.table({
    name: "transactions_schedules",
    columns: { id: text({ primaryKey: true }), data: text(), removed: integer({ default: 0 }) }
  }),
  entered: State.SQLite.table({
    name: "transactions_schedule_entries",
    columns: { id: text({ primaryKey: true }), schedule_id: text(), on: text(), transaction_id: text() }
  })
}

const TransactionIds = Schema.Array(TransactionId)

const Side = Schema.Struct({ id: TransactionId, accountId: AccountId, placement: Placement })

export const Restored = Schema.Struct({ ...Recorded.fields, transferId: Schema.NullOr(TransactionId) })

export type Restored = typeof Restored.Type

export const Changes = Schema.Struct({
  date: Schema.optionalKey(Day),
  payeeId: Schema.optionalKey(Schema.NullOr(PayeeId)),
  amount: Schema.optionalKey(Milliunits),
  memo: Schema.optionalKey(Memo),
  placement: Schema.optionalKey(Placement)
})

export const events = {
  moneyAssigned: Events.synced({
    name: "v1.MoneyAssigned",
    schema: Schema.Struct({ categoryId: CategoryId, month: Month, amount: Milliunits })
  }),
  moneyMoved: Events.synced({
    name: "v1.MoneyMoved",
    schema: Schema.Struct({ month: Month, from: Budgeted, to: Budgeted, amount: Milliunits })
  }),
  assignmentsApplied: Events.synced({
    name: "v1.AssignmentsApplied",
    schema: Schema.Struct({
      month: Month,
      amounts: Schema.Array(Schema.Struct({ categoryId: CategoryId, amount: Milliunits }))
    })
  }),
  transactionRecorded: Events.synced({
    name: "v1.TransactionRecorded",
    schema: Schema.Struct({ transaction: Recorded })
  }),
  transferRecorded: Events.synced({
    name: "v1.TransferRecorded",
    schema: Schema.Struct({ date: Day, amount: Milliunits, memo: Memo, out: Side, in: Side })
  }),
  transactionEdited: Events.synced({
    name: "v1.TransactionEdited",
    schema: Schema.Struct({ id: TransactionId, changes: Changes })
  }),
  transactionCleared: Events.synced({ name: "v1.TransactionCleared", schema: Schema.Struct({ ids: TransactionIds }) }),
  transactionUncleared: Events.synced({
    name: "v1.TransactionUncleared",
    schema: Schema.Struct({ ids: TransactionIds })
  }),
  transactionFlagged: Events.synced({
    name: "v1.TransactionFlagged",
    schema: Schema.Struct({ ids: TransactionIds, flag: Flag })
  }),
  transactionApproved: Events.synced({
    name: "v1.TransactionApproved",
    schema: Schema.Struct({ ids: TransactionIds })
  }),
  transactionMoved: Events.synced({
    name: "v1.TransactionMoved",
    schema: Schema.Struct({ ids: TransactionIds, accountId: AccountId })
  }),
  transactionDeleted: Events.synced({ name: "v1.TransactionDeleted", schema: Schema.Struct({ ids: TransactionIds }) }),
  accountReconciled: Events.synced({
    name: "v1.AccountReconciled",
    schema: Schema.Struct({ accountId: AccountId, on: Day, balance: Milliunits, adjustment: Schema.NullOr(Recorded) })
  }),
  categoryMerged: Events.synced({
    name: "v1.CategoryMerged",
    schema: Schema.Struct({ from: CategoryId, into: CategoryId })
  }),
  payeeAdded: Events.synced({ name: "v1.PayeeAdded", schema: Schema.Struct({ id: PayeeId, name: Payee }) }),
  payeeRenamed: Events.synced({ name: "v1.PayeeRenamed", schema: Schema.Struct({ id: PayeeId, name: Payee }) }),
  scheduleSaved: Events.synced({ name: "v1.ScheduleSaved", schema: Schema.Struct({ schedule: Schedule }) }),
  scheduleRemoved: Events.synced({ name: "v1.ScheduleRemoved", schema: Schema.Struct({ id: ScheduledTransactionId }) }),
  scheduledEntered: Events.synced({
    name: "v1.ScheduledEntered",
    schema: Schema.Struct({ scheduleId: ScheduledTransactionId, on: Day, transaction: Recorded })
  }),
  payeesMerged: Events.synced({
    name: "v1.PayeesMerged",
    schema: Schema.Struct({ into: PayeeId, merged: Schema.Array(PayeeId) })
  }),
  transactionsRestored: Events.synced({
    name: "v1.TransactionsRestored",
    schema: Schema.Struct({ entries: Schema.Array(Restored) })
  }),
  transactionUnapproved: Events.synced({
    name: "v1.TransactionUnapproved",
    schema: Schema.Struct({ ids: TransactionIds })
  }),
  reconcileReverted: Events.synced({
    name: "v1.ReconcileReverted",
    schema: Schema.Struct({
      accountId: AccountId,
      on: Day,
      balance: Milliunits,
      ids: TransactionIds,
      adjustment: Schema.NullOr(Recorded)
    })
  }),
  categorySplit: Events.synced({
    name: "v1.CategorySplit",
    schema: Schema.Struct({
      categories: Schema.Array(Schema.Struct({ id: CategoryId, into: Schema.NullOr(CategoryId) }))
    })
  }),
  payeesSplit: Events.synced({
    name: "v1.PayeesSplit",
    schema: Schema.Struct({
      payees: Schema.Array(Schema.Struct({ id: PayeeId, mergedInto: Schema.NullOr(PayeeId) }))
    })
  }),
  scheduledUnentered: Events.synced({
    name: "v1.ScheduledUnentered",
    schema: Schema.Struct({ scheduleId: ScheduledTransactionId, on: Day, transactionId: TransactionId })
  }),
  payeePinned: Events.synced({
    name: "v1.PayeePinned",
    schema: Schema.Struct({ id: PayeeId, position: Schema.Finite })
  }),
  payeeUnpinned: Events.synced({ name: "v1.PayeeUnpinned", schema: Schema.Struct({ id: PayeeId }) }),
  payeeIconSet: Events.synced({
    name: "v1.PayeeIconSet",
    schema: Schema.Struct({ id: PayeeId, icon: Schema.NullOr(PayeeIcon) })
  }),
  cardOpened: Events.synced({
    name: "v1.CardOpened",
    schema: Schema.Struct({ accountId: AccountId, paymentCategoryId: CategoryId })
  }),
  cardRemoved: Events.synced({ name: "v1.CardRemoved", schema: Schema.Struct({ accountId: AccountId }) }),
  siteIconFetched: Events.synced({
    name: "v1.SiteIconFetched",
    schema: Schema.Struct({ domain: Domain, image: SiteImage })
  })
}

const iconJson = Schema.encodeSync(Schema.fromJsonString(PayeeIcon))

type Entry = typeof tables.entries.Type

const scheduleJson = Schema.encodeSync(Schema.fromJsonString(Schedule))
const placementJson = Schema.encodeSync(Schema.fromJsonString(Placement))
const placementOf = Schema.decodeSync(Schema.fromJsonString(Placement))

const LineRow = Schema.Struct({
  month: Month,
  category_id: Schema.NullOr(CategoryId),
  account: Schema.NullOr(AccountId),
  amount: Milliunits
})

const CardRow = Schema.Struct({ account_id: AccountId, payment_category: CategoryId })
const AssignedRow = Schema.Struct({ month: Month, category_id: CategoryId, amount: Milliunits })

const MonthRow = Schema.Struct({
  month: Month,
  inflows: Milliunits,
  assigned: Milliunits,
  overspent: Milliunits,
  ready_carried: Milliunits,
  ready: Milliunits
})

const CategoryMonthRow = Schema.Struct({
  category_id: CategoryId,
  assigned: Milliunits,
  activity: Milliunits,
  carried: Milliunits,
  available: Milliunits,
  credit_overspent: Milliunits
})

const Latest = Schema.Struct({ month: Schema.NullOr(Month) })

const decoded =
  <A>(schema: Schema.Codec<A, unknown>) =>
  (rows: ReadonlyArray<unknown>): ReadonlyArray<A> =>
    Schema.decodeSync(Schema.Array(schema))(rows)

const toLine =
  (cards: ReadonlyArray<CardLink>) =>
  (row: typeof LineRow.Type): Line => {
    const card = cards.find((link) => link.card === row.account)?.card

    return {
      month: row.month,
      categoryId: row.category_id,
      amount: row.amount,
      ...(card === undefined ? {} : { card })
    }
  }

const cardsOf = (query: MaterializerContextQuery): ReadonlyArray<CardLink> =>
  decoded(CardRow)(
    query({ query: "SELECT account_id, payment_category FROM transactions_cards ORDER BY rowid", bindValues: {} })
  ).map((row) => ({ card: row.account_id, payment: row.payment_category }))

const cardOf = (query: MaterializerContextQuery, accountId: string): AccountId | undefined =>
  cardsOf(query).find((link) => link.card === accountId)?.card

const seedOf = (query: MaterializerContextQuery, month: Month): MonthRollup | undefined => {
  const found = decoded(MonthRow)(
    query({ query: "SELECT * FROM transactions_months WHERE month = $month", bindValues: { month } })
  )[0]

  if (found === undefined) return undefined

  const categories = decoded(CategoryMonthRow)(
    query({
      query:
        "SELECT category_id, assigned, activity, carried, available, credit_overspent FROM transactions_category_months WHERE month = $month ORDER BY rowid",
      bindValues: { month }
    })
  )

  return {
    month: found.month,
    inflows: found.inflows,
    assigned: found.assigned,
    overspent: found.overspent,
    readyCarried: found.ready_carried,
    readyToAssign: found.ready,
    categories: categories.map((row) =>
      fromStored({
        categoryId: row.category_id,
        assigned: row.assigned,
        activity: row.activity,
        carried: row.carried,
        available: row.available,
        creditOverspent: row.credit_overspent
      })
    )
  }
}

const storedLines = (
  query: MaterializerContextQuery,
  from: Month,
  cards: ReadonlyArray<CardLink>
): ReadonlyArray<Line> =>
  decoded(LineRow)(
    query({
      query:
        "SELECT l.month, l.category_id, e.account_id AS account, SUM(l.amount) AS amount FROM transactions_lines l LEFT JOIN transactions_entries e ON e.id = l.transaction_id WHERE l.month >= $from GROUP BY l.month, l.category_id, e.account_id ORDER BY l.month, MIN(l.rowid)",
      bindValues: { from }
    })
  ).map(toLine(cards))

const storedAssigned = (query: MaterializerContextQuery, from: Month): ReadonlyArray<Assigned> =>
  decoded(AssignedRow)(
    query({
      query: "SELECT month, category_id, amount FROM transactions_assigned WHERE month >= $from ORDER BY month, rowid",
      bindValues: { from }
    })
  ).map((row) => ({ month: row.month, categoryId: row.category_id, amount: row.amount }))

const firstStored = (query: MaterializerContextQuery): Month | undefined =>
  decoded(Latest)(query({ query: "SELECT MIN(month) AS month FROM transactions_months", bindValues: {} }))[0]?.month ??
  undefined

const everyMonthAgain = (
  query: MaterializerContextQuery,
  cards: (stored: ReadonlyArray<CardLink>) => ReadonlyArray<CardLink>
) => {
  const first = firstStored(query)

  return first === undefined ? [] : rollupWrites(query, { months: [first], removed: [], added: [], cards })
}

const withoutCard = (accountId: AccountId) => (stored: ReadonlyArray<CardLink>) =>
  stored.filter((link) => link.card !== accountId)

const lastStored = (query: MaterializerContextQuery): Month | undefined =>
  decoded(Latest)(query({ query: "SELECT MAX(month) AS month FROM transactions_months", bindValues: {} }))[0]?.month ??
  undefined

type Rewrite = {
  readonly months: ReadonlyArray<Month>
  readonly removed: ReadonlyArray<Line>
  readonly added: ReadonlyArray<Line>
  readonly assigned?: (stored: ReadonlyArray<Assigned>) => ReadonlyArray<Assigned>
  readonly cards?: (stored: ReadonlyArray<CardLink>) => ReadonlyArray<CardLink>
}

const earliest = (months: ReadonlyArray<Month>): Month =>
  months.reduce((first, month) => (month < first ? month : first))

const startOf = (changed: Month, last: Month | undefined): Month => {
  if (last === undefined) return changed
  const next = addMonths(last, 1)

  return next < changed ? next : changed
}

const rollupWrites = (query: MaterializerContextQuery, rewrite: Rewrite) => {
  const touched = [
    ...rewrite.months,
    ...rewrite.removed.map((line) => line.month),
    ...rewrite.added.map((line) => line.month)
  ]

  if (touched.length === 0) return []
  const from = startOf(earliest(touched), lastStored(query))
  const stored = storedAssigned(query, from)
  const cards = rewrite.cards === undefined ? cardsOf(query) : rewrite.cards(cardsOf(query))

  const months = recalculated({
    from,
    seed: seedOf(query, addMonths(from, -1)),
    stored: storedLines(query, from, cards),
    removed: rewrite.removed,
    added: rewrite.added,
    assigned: rewrite.assigned === undefined ? stored : rewrite.assigned(stored),
    lastStored: lastStored(query),
    cards
  })

  return [
    tables.months.delete().where({ month: { op: ">=", value: from } }),
    tables.categoryMonths.delete().where({ month: { op: ">=", value: from } }),
    ...months.flatMap((month) => [
      tables.months.insert({
        month: month.month,
        inflows: month.inflows,
        assigned: month.assigned,
        overspent: month.overspent,
        ready_carried: month.readyCarried,
        ready: month.readyToAssign
      }),
      ...month.categories.map((category) =>
        tables.categoryMonths.insert({
          id: `${month.month}:${category.categoryId}`,
          month: month.month,
          category_id: category.categoryId,
          assigned: category.assigned,
          activity: category.activity,
          carried: category.carried,
          available: category.available,
          credit_overspent: category.creditOverspent
        })
      )
    ])
  ]
}

const AccountMonthRow = Schema.Struct({ account_id: AccountId, month: Month, cleared: Milliunits, working: Milliunits })
const AccountSum = Schema.Struct({ month: Month, cleared: Schema.Int, amount: Milliunits })

const accountLineOf = (entry: Entry): AccountLine => ({
  accountId: AccountId.make(entry.account_id),
  month: Month.make(entry.month),
  amount: milliunits(entry.amount),
  cleared: entry.cleared !== "uncleared"
})

const accountSeed = (query: MaterializerContextQuery, accountId: AccountId, from: Month): ReadonlyArray<AccountMonth> =>
  decoded(AccountMonthRow)(
    query({
      query:
        "SELECT account_id, month, cleared, working FROM transactions_account_months WHERE account_id = $accountId AND month < $from ORDER BY month DESC LIMIT 1",
      bindValues: { accountId, from }
    })
  ).map((row) => ({ accountId: row.account_id, month: row.month, cleared: row.cleared, working: row.working }))

const accountSums = (query: MaterializerContextQuery, accountId: AccountId, from: Month): ReadonlyArray<AccountLine> =>
  decoded(AccountSum)(
    query({
      query:
        "SELECT month, cleared != 'uncleared' AS cleared, SUM(amount) AS amount FROM transactions_entries WHERE account_id = $accountId AND month >= $from GROUP BY month, cleared != 'uncleared' ORDER BY month",
      bindValues: { accountId, from }
    })
  ).map((row) => ({ accountId, month: row.month, amount: row.amount, cleared: row.cleared === 1 }))

const accountLast = (query: MaterializerContextQuery, accountId: AccountId): ReadonlyArray<Month> =>
  decoded(Latest)(
    query({
      query: "SELECT MAX(month) AS month FROM transactions_account_months WHERE account_id = $accountId",
      bindValues: { accountId }
    })
  ).flatMap((row) => (row.month === null ? [] : [row.month]))

const accountWrites = (
  query: MaterializerContextQuery,
  removed: ReadonlyArray<AccountLine>,
  added: ReadonlyArray<AccountLine>
) => {
  const changed = [...removed, ...added]

  if (changed.length === 0) return []
  const from = earliest(changed.map((line) => line.month))
  const accounts = [...new Set(changed.map((line) => line.accountId))]
  const lasts = accounts.flatMap((accountId) => accountLast(query, accountId))

  const months = accountsRecalculated({
    from,
    seeds: accounts.flatMap((accountId) => accountSeed(query, accountId, from)),
    stored: accounts.flatMap((accountId) => accountSums(query, accountId, from)),
    removed,
    added,
    lastStored: lasts.toSorted().at(-1)
  })

  return [
    ...accounts.map((accountId) =>
      tables.accountMonths.delete().where({ account_id: accountId, month: { op: ">=", value: from } })
    ),
    ...months.map((row) =>
      tables.accountMonths.insert({
        id: `${row.month}:${row.accountId}`,
        account_id: row.accountId,
        month: row.month,
        cleared: row.cleared,
        working: row.working
      })
    )
  ]
}

const entryOf = (query: MaterializerContextQuery, id: TransactionId): Entry | undefined =>
  query(tables.entries.where({ id }))[0]

const linesOfEntry =
  (query: MaterializerContextQuery) =>
  (entry: Entry): ReadonlyArray<Line> =>
    linesOf(
      Day.make(entry.date),
      milliunits(entry.amount),
      placementOf(entry.placement),
      cardOf(query, entry.account_id)
    )

const lineWrites = (id: TransactionId, lines: ReadonlyArray<Line>) => [
  tables.lines.delete().where({ transaction_id: id }),
  ...lines.map((line, index) =>
    tables.lines.insert({
      id: `${id}:${index}`,
      transaction_id: id,
      month: line.month,
      category_id: line.categoryId,
      amount: line.amount
    })
  )
]

const redirectFor =
  (query: MaterializerContextQuery) =>
  (categoryId: CategoryId): CategoryId => {
    const into = query(tables.merged.where({ id: categoryId }))[0]?.into

    return into === undefined ? categoryId : CategoryId.make(into)
  }

const payeeFor = (query: MaterializerContextQuery, payeeId: PayeeId | null): string | null => {
  if (payeeId === null) return null

  return query(tables.payees.where({ id: payeeId }))[0]?.merged_into ?? payeeId
}

type Entering = {
  readonly id: TransactionId
  readonly accountId: AccountId
  readonly date: Day
  readonly payeeId: PayeeId | null
  readonly amount: Milliunits
  readonly memo: Memo
  readonly flag: Flag
  readonly cleared: Recorded["cleared"]
  readonly approved: boolean
  readonly externalId: string | null
  readonly placement: Placement
  readonly transferId: TransactionId | null
}

const entering = (query: MaterializerContextQuery, entry: Entering) => {
  const placement = redirected(entry.placement, redirectFor(query))
  const lines = linesOf(entry.date, entry.amount, placement, cardOf(query, entry.accountId))

  return {
    lines,
    account: {
      accountId: entry.accountId,
      month: monthOf(entry.date),
      amount: entry.amount,
      cleared: entry.cleared !== "uncleared"
    },
    writes: [
      tables.entries.insert({
        id: entry.id,
        account_id: entry.accountId,
        date: entry.date,
        month: monthOf(entry.date),
        payee_id: payeeFor(query, entry.payeeId),
        amount: entry.amount,
        memo: entry.memo,
        flag: entry.flag,
        cleared: entry.cleared,
        approved: entry.approved ? 1 : 0,
        external_id: entry.externalId,
        placement: placementJson(placement),
        transfer_id: entry.transferId
      }),
      ...lineWrites(entry.id, lines)
    ]
  }
}

const recording = (query: MaterializerContextQuery, transaction: Recorded) => {
  if (entryOf(query, transaction.id) !== undefined) return []
  const entered = entering(query, { ...transaction, transferId: null })

  return [
    ...entered.writes,
    ...rollupWrites(query, { months: [], removed: [], added: entered.lines }),
    ...accountWrites(query, [], [entered.account])
  ]
}

const restoring = (query: MaterializerContextQuery, entries: ReadonlyArray<Restored>) => {
  const entered = entries
    .filter((entry) => entryOf(query, entry.id) === undefined)
    .map((entry) => entering(query, entry))

  return [
    ...entered.flatMap((entry) => entry.writes),
    ...rollupWrites(query, { months: [], removed: [], added: entered.flatMap((entry) => entry.lines) }),
    ...accountWrites(
      query,
      [],
      entered.map((entry) => entry.account)
    )
  ]
}

const withPartners = (query: MaterializerContextQuery, given: ReadonlyArray<TransactionId>): ReadonlyArray<Entry> => {
  const found = [
    ...query(tables.entries.where({ id: { op: "IN", value: given } })),
    ...query(tables.entries.where({ transfer_id: { op: "IN", value: given } }))
  ]

  return [...new Map(found.map((entry) => [entry.id, entry])).values()]
}

const deleting = (query: MaterializerContextQuery, given: ReadonlyArray<TransactionId>) => {
  const doomed = withPartners(query, given)

  return [
    ...doomed.flatMap((entry) => [
      tables.entries.delete().where({ id: entry.id }),
      tables.lines.delete().where({ transaction_id: entry.id })
    ]),
    ...rollupWrites(query, { months: [], removed: doomed.flatMap(linesOfEntry(query)), added: [] }),
    ...accountWrites(query, doomed.map(accountLineOf), [])
  ]
}

type Edit = typeof Changes.Type

const editedEntry = (entry: Entry, changes: Edit, redirect: (categoryId: CategoryId) => CategoryId): Entry => ({
  ...entry,
  date: changes.date ?? entry.date,
  month: changes.date === undefined ? entry.month : monthOf(changes.date),
  payee_id: changes.payeeId === undefined ? entry.payee_id : changes.payeeId,
  amount: changes.amount ?? entry.amount,
  memo: changes.memo ?? entry.memo,
  placement: changes.placement === undefined ? entry.placement : placementJson(redirected(changes.placement, redirect))
})

const partnerEdit = (changes: Edit): Edit => ({
  ...(changes.date === undefined ? {} : { date: changes.date }),
  ...(changes.amount === undefined ? {} : { amount: milliunits(0 - changes.amount) }),
  ...(changes.memo === undefined ? {} : { memo: changes.memo })
})

const editing = (query: MaterializerContextQuery, id: TransactionId, changes: Edit) => {
  const entry = entryOf(query, id)

  if (entry === undefined) return []
  const partner = entry.transfer_id === null ? undefined : entryOf(query, TransactionId.make(entry.transfer_id))
  const redirect = redirectFor(query)

  const pairs = [
    { before: entry, after: editedEntry(entry, changes, redirect) },
    ...(partner === undefined ? [] : [{ before: partner, after: editedEntry(partner, partnerEdit(changes), redirect) }])
  ]

  return [
    ...pairs.flatMap(({ after }) => [
      tables.entries
        .update({
          date: after.date,
          month: after.month,
          payee_id: after.payee_id,
          amount: after.amount,
          memo: after.memo,
          placement: after.placement
        })
        .where({ id: after.id }),
      ...lineWrites(TransactionId.make(after.id), linesOfEntry(query)(after))
    ]),
    ...rollupWrites(query, {
      months: [],
      removed: pairs.flatMap(({ before }) => linesOfEntry(query)(before)),
      added: pairs.flatMap(({ after }) => linesOfEntry(query)(after))
    }),
    ...accountWrites(
      query,
      pairs.map(({ before }) => accountLineOf(before)),
      pairs.map(({ after }) => accountLineOf(after))
    )
  ]
}

const restating = (query: MaterializerContextQuery, before: ReadonlyArray<Entry>, change: (entry: Entry) => Entry) =>
  accountWrites(
    query,
    before.map(accountLineOf),
    before.map((entry) => accountLineOf(change(entry)))
  )

const assignedAt = (stored: ReadonlyArray<Assigned>, month: Month, categoryId: CategoryId): Milliunits =>
  stored.find((entry) => entry.month === month && entry.categoryId === categoryId)?.amount ?? milliunits(0)

const withAmounts = (
  stored: ReadonlyArray<Assigned>,
  month: Month,
  amounts: ReadonlyArray<{ readonly categoryId: CategoryId; readonly amount: Milliunits }>
): ReadonlyArray<Assigned> => [
  ...stored.filter(
    (entry) => !(entry.month === month && amounts.some((given) => given.categoryId === entry.categoryId))
  ),
  ...amounts.map((given) => ({ month, categoryId: given.categoryId, amount: given.amount }))
]

const assigning = (
  query: MaterializerContextQuery,
  month: Month,
  amounts: ReadonlyArray<{ readonly categoryId: CategoryId; readonly amount: Milliunits }>
) => [
  ...amounts.map((given) =>
    tables.assigned
      .insert({ id: `${month}:${given.categoryId}`, month, category_id: given.categoryId, amount: given.amount })
      .onConflict("id", "replace")
  ),
  ...rollupWrites(query, {
    months: [month],
    removed: [],
    added: [],
    assigned: (stored) => withAmounts(stored, month, amounts)
  })
]

const moved = (
  stored: ReadonlyArray<Assigned>,
  month: Month,
  from: Budgeted,
  to: Budgeted,
  amount: Milliunits
): ReadonlyArray<{ readonly categoryId: CategoryId; readonly amount: Milliunits }> => [
  ...(from._tag === "Category"
    ? [{ categoryId: from.categoryId, amount: milliunits(assignedAt(stored, month, from.categoryId) - amount) }]
    : []),
  ...(to._tag === "Category"
    ? [{ categoryId: to.categoryId, amount: milliunits(assignedAt(stored, month, to.categoryId) + amount) }]
    : [])
]

const Usage = Schema.Struct({ transaction_id: TransactionId })

const merging = (query: MaterializerContextQuery, from: CategoryId, into: CategoryId) => {
  if (from === into) return []

  const usedBy = decoded(Usage)(
    query({
      query: "SELECT DISTINCT transaction_id FROM transactions_lines WHERE category_id = $from",
      bindValues: { from }
    })
  ).map((row) => row.transaction_id)

  const users = query(tables.entries.where({ id: { op: "IN", value: usedBy } }))
  const redirect = (categoryId: CategoryId) => (categoryId === from ? into : categoryId)

  const assignedTo = (categoryId: CategoryId) =>
    decoded(AssignedRow)(
      query({
        query: "SELECT month, category_id, amount FROM transactions_assigned WHERE category_id = $categoryId",
        bindValues: { categoryId }
      })
    )

  const already = assignedTo(into)

  const sums = assignedTo(from).map((row) => ({
    month: row.month,
    categoryId: into,
    amount: milliunits(row.amount + (already.find((entry) => entry.month === row.month)?.amount ?? 0))
  }))

  const replaced = (entry: Assigned): boolean => {
    if (entry.categoryId === from) return true

    return sums.some((sum) => sum.month === entry.month && sum.categoryId === entry.categoryId)
  }

  const combined = (stored: ReadonlyArray<Assigned>): ReadonlyArray<Assigned> => [
    ...stored.filter((entry) => !replaced(entry)),
    ...sums
  ]

  const changed = users.map((entry) => ({
    before: entry,
    after: { ...entry, placement: placementJson(redirected(placementOf(entry.placement), redirect)) }
  }))

  return [
    tables.merged.insert({ id: from, into }).onConflict("id", "replace"),
    tables.merged.update({ into }).where({ into: from }),
    ...changed.flatMap(({ after }) => [
      tables.entries.update({ placement: after.placement }).where({ id: after.id }),
      ...lineWrites(TransactionId.make(after.id), linesOfEntry(query)(after))
    ]),
    tables.assigned.delete().where({ category_id: from }),
    ...sums.map((sum) =>
      tables.assigned
        .insert({ id: `${sum.month}:${into}`, month: sum.month, category_id: into, amount: sum.amount })
        .onConflict("id", "replace")
    ),
    ...rollupWrites(query, {
      months: sums.map((sum) => sum.month),
      removed: changed.flatMap(({ before }) => linesOfEntry(query)(before)),
      added: changed.flatMap(({ after }) => linesOfEntry(query)(after)),
      assigned: combined
    })
  ]
}

const reconciling = (query: MaterializerContextQuery, accountId: AccountId, on: Day, adjustment: Recorded | null) => [
  tables.entries
    .update({ cleared: "reconciled" })
    .where({ account_id: accountId, cleared: "cleared", date: { op: "<=", value: on } }),
  ...(adjustment === null ? [] : recording(query, { ...adjustment, cleared: "reconciled" }))
]

export const materializers = State.SQLite.materializers(events, {
  "v1.MoneyAssigned": ({ categoryId, month, amount }, { query }) => assigning(query, month, [{ categoryId, amount }]),
  "v1.MoneyMoved": ({ month, from, to, amount }, { query }) =>
    assigning(query, month, moved(storedAssigned(query, month), month, from, to, amount)),
  "v1.AssignmentsApplied": ({ month, amounts }, { query }) => assigning(query, month, amounts),
  "v1.TransactionRecorded": ({ transaction }, { query }) => recording(query, transaction),
  "v1.TransferRecorded": ({ date, amount, memo, out, in: incoming }, { query }) => {
    if (entryOf(query, out.id) !== undefined) return []
    const common = { date, memo, payeeId: null, flag: "none" as const, cleared: "uncleared" as const, approved: true }

    const leaving = entering(query, {
      ...common,
      ...out,
      amount: milliunits(0 - amount),
      externalId: null,
      transferId: incoming.id
    })

    const arriving = entering(query, { ...common, ...incoming, amount, externalId: null, transferId: out.id })

    return [
      ...leaving.writes,
      ...arriving.writes,
      ...rollupWrites(query, { months: [], removed: [], added: [...leaving.lines, ...arriving.lines] }),
      ...accountWrites(query, [], [leaving.account, arriving.account])
    ]
  },
  "v1.TransactionEdited": ({ id, changes }, { query }) => editing(query, id, changes),
  "v1.TransactionCleared": ({ ids }, { query }) => [
    tables.entries.update({ cleared: "cleared" }).where({ id: { op: "IN", value: ids }, cleared: "uncleared" }),
    ...restating(
      query,
      query(tables.entries.where({ id: { op: "IN", value: ids }, cleared: "uncleared" })),
      (entry) => ({
        ...entry,
        cleared: "cleared"
      })
    )
  ],
  "v1.TransactionUncleared": ({ ids }, { query }) => [
    tables.entries.update({ cleared: "uncleared" }).where({ id: { op: "IN", value: ids }, cleared: "cleared" }),
    ...restating(query, query(tables.entries.where({ id: { op: "IN", value: ids }, cleared: "cleared" })), (entry) => ({
      ...entry,
      cleared: "uncleared"
    }))
  ],
  "v1.TransactionFlagged": ({ ids, flag }) => tables.entries.update({ flag }).where({ id: { op: "IN", value: ids } }),
  "v1.TransactionApproved": ({ ids }) => tables.entries.update({ approved: 1 }).where({ id: { op: "IN", value: ids } }),
  "v1.TransactionMoved": ({ ids, accountId }, { query }) => [
    tables.entries.update({ account_id: accountId }).where({ id: { op: "IN", value: ids }, transfer_id: null }),
    ...restating(query, query(tables.entries.where({ id: { op: "IN", value: ids }, transfer_id: null })), (entry) => ({
      ...entry,
      account_id: accountId
    }))
  ],
  "v1.TransactionDeleted": ({ ids }, { query }) => deleting(query, ids),
  "v1.AccountReconciled": ({ accountId, on, adjustment }, { query }) => reconciling(query, accountId, on, adjustment),
  "v1.CategoryMerged": ({ from, into }, { query }) => merging(query, from, into),
  "v1.ScheduleSaved": ({ schedule }) =>
    tables.schedules.insert({ id: schedule.id, data: scheduleJson(schedule), removed: 0 }).onConflict("id", "replace"),
  "v1.ScheduleRemoved": ({ id }) => tables.schedules.update({ removed: 1 }).where({ id }),
  "v1.ScheduledEntered": ({ scheduleId, on, transaction }, { query }) =>
    query(tables.entered.where({ id: `${scheduleId}:${on}` })).length > 0
      ? []
      : [
          tables.entered.insert({
            id: `${scheduleId}:${on}`,
            schedule_id: scheduleId,
            on,
            transaction_id: transaction.id
          }),
          ...recording(query, { ...transaction, approved: false })
        ],
  "v1.PayeeAdded": ({ id, name }) => tables.payees.insert({ id, name, merged_into: null }).onConflict("id", "ignore"),
  "v1.PayeeRenamed": ({ id, name }) => tables.payees.update({ name }).where({ id }),
  "v1.PayeesMerged": ({ into, merged }) => {
    const others = merged.filter((id) => id !== into)

    return [
      tables.payees.update({ merged_into: into }).where({ id: { op: "IN", value: others } }),
      tables.payees.update({ merged_into: into }).where({ merged_into: { op: "IN", value: others } }),
      tables.entries.update({ payee_id: into }).where({ payee_id: { op: "IN", value: others } })
    ]
  },
  "v1.TransactionsRestored": ({ entries }, { query }) => restoring(query, entries),
  "v1.TransactionUnapproved": ({ ids }) =>
    tables.entries.update({ approved: 0 }).where({ id: { op: "IN", value: ids } }),
  "v1.ReconcileReverted": ({ ids, adjustment }, { query }) => [
    tables.entries.update({ cleared: "cleared" }).where({ id: { op: "IN", value: ids }, cleared: "reconciled" }),
    ...(adjustment === null ? [] : deleting(query, [adjustment.id]))
  ],
  "v1.CategorySplit": ({ categories }) =>
    categories.map((category) =>
      category.into === null
        ? tables.merged.delete().where({ id: category.id })
        : tables.merged.insert({ id: category.id, into: category.into }).onConflict("id", "replace")
    ),
  "v1.PayeesSplit": ({ payees }) =>
    payees.map((payee) => tables.payees.update({ merged_into: payee.mergedInto }).where({ id: payee.id })),
  "v1.ScheduledUnentered": ({ scheduleId, on, transactionId }, { query }) => [
    tables.entered.delete().where({ id: `${scheduleId}:${on}` }),
    ...deleting(query, [transactionId])
  ],
  "v1.PayeePinned": ({ id, position }) => tables.payees.update({ pinned: position }).where({ id }),
  "v1.PayeeUnpinned": ({ id }) => tables.payees.update({ pinned: null }).where({ id }),
  "v1.PayeeIconSet": ({ id, icon }) =>
    tables.payees.update({ icon: icon === null ? null : iconJson(icon) }).where({ id }),
  "v1.CardOpened": ({ accountId, paymentCategoryId }, { query }) => [
    tables.cards
      .insert({ account_id: accountId, payment_category: paymentCategoryId })
      .onConflict("account_id", "replace"),
    ...everyMonthAgain(query, (stored) => [
      ...withoutCard(accountId)(stored),
      { card: accountId, payment: paymentCategoryId }
    ])
  ],
  "v1.CardRemoved": ({ accountId }, { query }) => [
    tables.cards.delete().where({ account_id: accountId }),
    ...everyMonthAgain(query, withoutCard(accountId))
  ],
  "v1.SiteIconFetched": ({ domain, image }) =>
    tables.siteIcons.insert({ domain, image }).onConflict("domain", "replace")
})
