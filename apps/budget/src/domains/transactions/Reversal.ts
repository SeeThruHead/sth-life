import { Option, Schema } from "effect"
import { on, reversing, rowsOf } from "@sth-life/framework/Reversal.ts"
import type { Ask, Bind, Event } from "@sth-life/framework/Reversal.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { events } from "./Events.ts"
import type { Changes, Restored } from "./Events.ts"
import { ExternalId, Placement } from "./Ledger.ts"
import type { Recorded } from "./Ledger.ts"
import { PayeeIcon, SiteImage } from "./QuickEntry.ts"
import { Schedule } from "./Schedule.ts"
import { Cleared, Flag, Memo, Payee } from "./Transaction.ts"

const IdsJson = Schema.fromJsonString(Schema.Array(Schema.String))

const listed = (ids: ReadonlyArray<string>) => ({ ids: Schema.encodeSync(IdsJson)(ids) })

const inList = "IN (SELECT value FROM json_each($ids))"

const EntryRow = Schema.Struct({
  id: TransactionId,
  account_id: AccountId,
  date: Day,
  payee_id: Schema.NullOr(PayeeId),
  amount: Milliunits,
  memo: Memo,
  flag: Flag,
  cleared: Cleared,
  approved: Schema.Int,
  external_id: Schema.NullOr(ExternalId),
  placement: Schema.fromJsonString(Placement),
  transfer_id: Schema.NullOr(TransactionId)
})

type EntryRow = typeof EntryRow.Type

const columns =
  "id, account_id, date, payee_id, amount, memo, flag, cleared, approved, external_id, placement, transfer_id"

const entryRows = rowsOf(EntryRow)

const entriesWhere = (ask: Ask, where: string, bindValues: Bind) =>
  entryRows(ask, `SELECT ${columns} FROM transactions_entries WHERE ${where} ORDER BY rowid`, bindValues)

const entries = (ask: Ask, ids: ReadonlyArray<TransactionId>) => entriesWhere(ask, `id ${inList}`, listed(ids))

const withPartners = (ask: Ask, ids: ReadonlyArray<TransactionId>) =>
  entriesWhere(ask, `id ${inList} OR transfer_id ${inList}`, listed(ids))

const recordedOf = (row: EntryRow): Recorded => ({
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

const restoredOf = (row: EntryRow): Restored => ({ ...recordedOf(row), transferId: row.transfer_id })

const missing = (ask: Ask, ids: ReadonlyArray<TransactionId>) => {
  const present = new Set(entries(ask, ids).map((row) => row.id))

  return ids.filter((id) => !present.has(id))
}

const deletedUnlessThere = (ask: Ask, ids: ReadonlyArray<TransactionId>): ReadonlyArray<Event> => {
  const fresh = missing(ask, ids)

  return fresh.length === 0 ? [] : [events.transactionDeleted({ ids: fresh })]
}

const idsOf = (rows: ReadonlyArray<EntryRow>) => rows.map((row) => row.id)

const groupedBy = <K>(rows: ReadonlyArray<EntryRow>, key: (row: EntryRow) => K) =>
  [...new Set(rows.map(key))].map((value) => ({ value, ids: idsOf(rows.filter((row) => key(row) === value)) }))

const whenAny = (ids: ReadonlyArray<TransactionId>, event: (ids: ReadonlyArray<TransactionId>) => Event) =>
  ids.length === 0 ? [] : [event(ids)]

const AmountRow = Schema.Struct({ amount: Milliunits })
const amountRows = rowsOf(AmountRow)

const assignedAt = (ask: Ask, month: Month, categoryId: CategoryId): Milliunits =>
  amountRows(ask, "SELECT amount FROM transactions_assigned WHERE id = $id", { id: `${month}:${categoryId}` })[0]
    ?.amount ?? milliunits(0)

type Edit = typeof Changes.Type

const priorOf = (row: EntryRow, changes: Edit): Edit => ({
  ...(changes.date === undefined ? {} : { date: row.date }),
  ...(changes.payeeId === undefined ? {} : { payeeId: row.payee_id }),
  ...(changes.amount === undefined ? {} : { amount: row.amount }),
  ...(changes.memo === undefined ? {} : { memo: row.memo }),
  ...(changes.placement === undefined ? {} : { placement: row.placement })
})

const MergeRow = Schema.Struct({ id: CategoryId, into: CategoryId })
const mergeRows = rowsOf(MergeRow)

const categoryMerges = (ask: Ask, ids: ReadonlyArray<CategoryId>) => {
  const found = mergeRows(ask, `SELECT id, "into" FROM transactions_merged_categories WHERE id ${inList}`, listed(ids))

  return ids.map((id) => ({ id, into: found.find((row) => row.id === id)?.into ?? null }))
}

const IdRow = Schema.Struct({ id: CategoryId })

const pointingAt = (ask: Ask, categoryId: CategoryId) =>
  rowsOf(IdRow)(ask, `SELECT id FROM transactions_merged_categories WHERE "into" = $categoryId`, { categoryId }).map(
    (row) => row.id
  )

const MonthRow = Schema.Struct({ month: Month })

const assignedMonths = (ask: Ask, categoryId: CategoryId) =>
  rowsOf(MonthRow)(ask, "SELECT month FROM transactions_assigned WHERE category_id = $categoryId ORDER BY month", {
    categoryId
  }).map((row) => row.month)

const usersOf = (ask: Ask, categoryId: CategoryId) =>
  entriesWhere(ask, "id IN (SELECT transaction_id FROM transactions_lines WHERE category_id = $categoryId)", {
    categoryId
  })

const splitFrom = (ask: Ask, from: CategoryId, into: CategoryId): ReadonlyArray<Event> => [
  events.categorySplit({ categories: categoryMerges(ask, [from, ...pointingAt(ask, from)]) }),
  ...usersOf(ask, from).map((row) => events.transactionEdited({ id: row.id, changes: { placement: row.placement } })),
  ...assignedMonths(ask, from).map((month) =>
    events.assignmentsApplied({
      month,
      amounts: [
        { categoryId: from, amount: assignedAt(ask, month, from) },
        { categoryId: into, amount: assignedAt(ask, month, into) }
      ]
    })
  )
]

const PayeeRow = Schema.Struct({ id: PayeeId, name: Payee, merged_into: Schema.NullOr(PayeeId) })
const payeeRows = rowsOf(PayeeRow)

const QuickRow = Schema.Struct({
  pinned: Schema.NullOr(Schema.Finite),
  icon: Schema.NullOr(Schema.fromJsonString(PayeeIcon))
})

const quickRows = (ask: Ask, id: PayeeId) =>
  rowsOf(QuickRow)(ask, "SELECT pinned, icon FROM transactions_payees WHERE id = $id", { id })

const pinnedBack = (id: PayeeId, pinned: number | null): Event =>
  pinned === null ? events.payeeUnpinned({ id }) : events.payeePinned({ id, position: pinned })

const SiteRow = Schema.Struct({ image: SiteImage })

const CardRow = Schema.Struct({ payment_category: CategoryId })

const cardRows = (ask: Ask, accountId: AccountId) =>
  rowsOf(CardRow)(ask, "SELECT payment_category FROM transactions_cards WHERE account_id = $id", { id: accountId })

const cardBack = (ask: Ask, accountId: AccountId): ReadonlyArray<Event> => {
  const prior = cardRows(ask, accountId)[0]

  return prior === undefined
    ? [events.cardRemoved({ accountId })]
    : [events.cardOpened({ accountId, paymentCategoryId: prior.payment_category })]
}

const payeesWhere = (ask: Ask, where: string, ids: ReadonlyArray<PayeeId>) =>
  payeeRows(ask, `SELECT id, name, merged_into FROM transactions_payees WHERE ${where} ORDER BY rowid`, listed(ids))

const payeeMerges = (ask: Ask, ids: ReadonlyArray<PayeeId>) =>
  payeesWhere(ask, `id ${inList}`, ids).map((row) => ({ id: row.id, mergedInto: row.merged_into }))

const unmerged = (ask: Ask, others: ReadonlyArray<PayeeId>): ReadonlyArray<Event> => [
  events.payeesSplit({
    payees: payeesWhere(ask, `id ${inList} OR merged_into ${inList}`, others).map((row) => ({
      id: row.id,
      mergedInto: row.merged_into
    }))
  }),
  ...entriesWhere(ask, `payee_id ${inList}`, listed(others)).map((row) =>
    events.transactionEdited({ id: row.id, changes: { payeeId: row.payee_id } })
  )
]

const ScheduleRow = Schema.Struct({ data: Schema.fromJsonString(Schedule), removed: Schema.Int })

const activeSchedule = (ask: Ask, id: string) =>
  Option.fromNullishOr(
    rowsOf(ScheduleRow)(ask, "SELECT data, removed FROM transactions_schedules WHERE id = $id", { id }).find(
      (row) => row.removed === 0
    )
  )

const EnteredRow = Schema.Struct({ transaction_id: TransactionId })

const enteredOn = (ask: Ask, id: string) =>
  rowsOf(EnteredRow)(ask, "SELECT transaction_id FROM transactions_schedule_entries WHERE id = $id", { id })

const reconciledIds = (ask: Ask, accountId: AccountId, day: Day) =>
  idsOf(entriesWhere(ask, "account_id = $accountId AND cleared = 'cleared' AND date <= $on", { accountId, on: day }))

export const reverse = reversing([
  on(events.moneyAssigned, (ask, { categoryId, month }) => [
    events.moneyAssigned({ categoryId, month, amount: assignedAt(ask, month, categoryId) })
  ]),
  on(events.assignmentsApplied, (ask, { month, amounts }) => [
    events.assignmentsApplied({
      month,
      amounts: amounts.map(({ categoryId }) => ({ categoryId, amount: assignedAt(ask, month, categoryId) }))
    })
  ]),
  on(events.moneyMoved, (_, { month, from, to, amount }) => [events.moneyMoved({ month, from: to, to: from, amount })]),
  on(events.transactionRecorded, (ask, { transaction }) => deletedUnlessThere(ask, [transaction.id])),
  on(events.transferRecorded, (ask, { out }) => deletedUnlessThere(ask, [out.id])),
  on(events.transactionsRestored, (ask, restored) =>
    deletedUnlessThere(
      ask,
      restored.entries.map((entry) => entry.id)
    )
  ),
  on(events.transactionDeleted, (ask, { ids }) => {
    const found = withPartners(ask, ids)

    return found.length === 0 ? [] : [events.transactionsRestored({ entries: found.map(restoredOf) })]
  }),
  on(events.transactionEdited, (ask, { id, changes }) =>
    entries(ask, [id]).map((row) => events.transactionEdited({ id, changes: priorOf(row, changes) }))
  ),
  on(events.transactionCleared, (ask, { ids }) =>
    whenAny(idsOf(entries(ask, ids).filter((row) => row.cleared === "uncleared")), (changed) =>
      events.transactionUncleared({ ids: changed })
    )
  ),
  on(events.transactionUncleared, (ask, { ids }) =>
    whenAny(idsOf(entries(ask, ids).filter((row) => row.cleared === "cleared")), (changed) =>
      events.transactionCleared({ ids: changed })
    )
  ),
  on(events.transactionFlagged, (ask, { ids }) =>
    groupedBy(entries(ask, ids), (row) => row.flag).map(({ value, ids: flagged }) =>
      events.transactionFlagged({ ids: flagged, flag: value })
    )
  ),
  on(events.transactionApproved, (ask, { ids }) =>
    whenAny(idsOf(entries(ask, ids).filter((row) => row.approved === 0)), (changed) =>
      events.transactionUnapproved({ ids: changed })
    )
  ),
  on(events.transactionUnapproved, (ask, { ids }) =>
    whenAny(idsOf(entries(ask, ids).filter((row) => row.approved === 1)), (changed) =>
      events.transactionApproved({ ids: changed })
    )
  ),
  on(events.transactionMoved, (ask, { ids }) =>
    groupedBy(
      entries(ask, ids).filter((row) => row.transfer_id === null),
      (row) => row.account_id
    ).map(({ value, ids: moved }) => events.transactionMoved({ ids: moved, accountId: value }))
  ),
  on(events.accountReconciled, (ask, { accountId, on: day, balance, adjustment }) => {
    const ids = reconciledIds(ask, accountId, day)
    const added = adjustment !== null && missing(ask, [adjustment.id]).length > 0 ? adjustment : null

    if (ids.length === 0 && added === null) return []

    return [events.reconcileReverted({ accountId, on: day, balance, ids, adjustment: added })]
  }),
  on(events.reconcileReverted, (_, { accountId, on: day, balance, adjustment }) => [
    events.accountReconciled({ accountId, on: day, balance, adjustment })
  ]),
  on(events.categoryMerged, (ask, { from, into }) => (from === into ? [] : splitFrom(ask, from, into))),
  on(events.categorySplit, (ask, { categories }) => [
    events.categorySplit({
      categories: categoryMerges(
        ask,
        categories.map((category) => category.id)
      )
    })
  ]),
  on(events.payeesMerged, (ask, { into, merged }) => {
    const others = merged.filter((id) => id !== into)

    return others.length === 0 ? [] : unmerged(ask, others)
  }),
  on(events.payeesSplit, (ask, { payees }) => [
    events.payeesSplit({
      payees: payeeMerges(
        ask,
        payees.map((payee) => payee.id)
      )
    })
  ]),
  on(events.payeePinned, (ask, { id }) => quickRows(ask, id).map((row) => pinnedBack(id, row.pinned))),
  on(events.payeeUnpinned, (ask, { id }) =>
    quickRows(ask, id).flatMap((row) => (row.pinned === null ? [] : [pinnedBack(id, row.pinned)]))
  ),
  on(events.payeeIconSet, (ask, { id }) =>
    quickRows(ask, id).map((row) => events.payeeIconSet({ id, icon: row.icon }))
  ),
  on(events.siteIconFetched, (ask, { domain }) =>
    rowsOf(SiteRow)(ask, "SELECT image FROM transactions_site_icons WHERE domain = $domain", { domain }).map((row) =>
      events.siteIconFetched({ domain, image: row.image })
    )
  ),
  on(events.cardOpened, (ask, { accountId }) => cardBack(ask, accountId)),
  on(events.cardRemoved, (ask, { accountId }) =>
    cardRows(ask, accountId).length === 0 ? [] : cardBack(ask, accountId)
  ),
  on(events.payeeRenamed, (ask, { id }) =>
    payeesWhere(ask, `id ${inList}`, [id]).map((row) => events.payeeRenamed({ id, name: row.name }))
  ),
  on(events.scheduleSaved, (ask, { schedule }) =>
    Option.match(activeSchedule(ask, schedule.id), {
      onNone: () => [events.scheduleRemoved({ id: schedule.id })],
      onSome: (prior) => [events.scheduleSaved({ schedule: prior.data })]
    })
  ),
  on(events.scheduleRemoved, (ask, { id }) =>
    Option.match(activeSchedule(ask, id), {
      onNone: () => [],
      onSome: (prior) => [events.scheduleSaved({ schedule: prior.data })]
    })
  ),
  on(events.scheduledEntered, (ask, { scheduleId, on: day, transaction }) =>
    enteredOn(ask, `${scheduleId}:${day}`).length > 0
      ? []
      : [events.scheduledUnentered({ scheduleId, on: day, transactionId: transaction.id })]
  ),
  on(events.scheduledUnentered, (ask, { scheduleId, on: day, transactionId }) =>
    enteredOn(ask, `${scheduleId}:${day}`).length === 0
      ? []
      : entries(ask, [transactionId]).map((row) =>
          events.scheduledEntered({ scheduleId, on: day, transaction: recordedOf(row) })
        )
  )
])
