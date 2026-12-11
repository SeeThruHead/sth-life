import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import * as fc from "fast-check"
import { Day } from "@sth-life/kernel/Day.ts"
import { freshStore, rows } from "../../../test/live.ts"
import { AccountId, CategoryId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits, dollars, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { events } from "./Events.ts"
import { linesOf, monthEntries } from "./Ledger.ts"
import type { Budgeted, Placement, Recorded } from "./Ledger.ts"
import { rollup } from "./Rollup.ts"
import { Every } from "./Schedule.ts"
import type { Schedule } from "./Schedule.ts"
import { Domain, Emoji, SiteImage } from "./QuickEntry.ts"
import { Memo, Payee } from "./Transaction.ts"

const checking = AccountId.make("01900000-0000-7000-8000-a00000000001")
const savings = AccountId.make("01900000-0000-7000-8000-a00000000002")
const groceries = CategoryId.make("01900000-0000-7000-8000-c00000000001")
const rent = CategoryId.make("01900000-0000-7000-8000-c00000000002")
const food = CategoryId.make("01900000-0000-7000-8000-c00000000003")
const tims = PayeeId.make("01900000-0000-7000-8000-d00000000001")
const timHortons = PayeeId.make("01900000-0000-7000-8000-d00000000002")
const february = Month.make("2026-02")
const march = Month.make("2026-03")

const transactionId = (n: number) => TransactionId.make(`01900000-0000-7000-8000-${String(e00000000000 + n)}`)
const e00000000000 = 700000000000

const category = (categoryId: CategoryId): Placement => ({ _tag: "Category", categoryId })
const ready: Placement = { _tag: "ReadyToAssign" }
const budgeted = (categoryId: CategoryId): Budgeted => ({ _tag: "Category", categoryId })
const toReady: Budgeted = { _tag: "ReadyToAssign" }

const recorded = (n: number, date: string, amount: number, placement: Placement, extra: Partial<Recorded> = {}) =>
  events.transactionRecorded({
    transaction: {
      id: transactionId(n),
      accountId: checking,
      date: Day.make(date),
      payeeId: null,
      amount: dollars(amount),
      memo: Memo.make(""),
      flag: "none",
      cleared: "uncleared",
      approved: true,
      externalId: null,
      placement,
      ...extra
    }
  })

const linesFrom = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ month: Month, category_id: Schema.NullOr(CategoryId), amount: Milliunits }))
)

const assignedFrom = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ month: Month, category_id: CategoryId, amount: Milliunits }))
)

const monthsTable = (store: Effect.Success<typeof freshStore>) =>
  rows(
    store,
    "SELECT month, inflows, assigned, overspent, ready_carried, ready FROM transactions_months ORDER BY month"
  )

const categoryTable = (store: Effect.Success<typeof freshStore>) =>
  rows(
    store,
    "SELECT month, category_id, assigned, activity, carried, available FROM transactions_category_months ORDER BY month, category_id"
  )

describe("transactions events", () => {
  it.effect("income and spending fill the month: Ready to Assign, activity and what is available", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 3500, ready),
        recorded(1, "2026-02-01", 9999, ready),
        events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(400) }),
        recorded(2, "2026-02-14", -450, category(groceries))
      )

      assert.deepStrictEqual(monthsTable(store), [
        { month: february, inflows: 3500000, assigned: 400000, overspent: 50000, ready_carried: 0, ready: 3100000 }
      ])
      assert.deepStrictEqual(categoryTable(store), [
        { month: february, category_id: groceries, assigned: 400000, activity: -450000, carried: 0, available: -50000 }
      ])
    })
  )

  it.effect("editing a past transaction rolls every later month forward", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 1000, ready),
        events.moneyAssigned({ categoryId: rent, month: february, amount: dollars(500) }),
        recorded(2, "2026-02-03", -300, category(rent)),
        recorded(3, "2026-03-03", -100, category(rent))
      )
      assert.deepStrictEqual(rows(store, "SELECT month, available FROM transactions_category_months ORDER BY month"), [
        { month: february, available: 200000 },
        { month: march, available: 100000 }
      ])

      store.commit(events.transactionEdited({ id: transactionId(2), changes: { amount: dollars(-450) } }))
      assert.deepStrictEqual(rows(store, "SELECT month, available FROM transactions_category_months ORDER BY month"), [
        { month: february, available: 50000 },
        { month: march, available: -50000 }
      ])

      store.commit(
        events.transactionEdited({
          id: transactionId(2),
          changes: { date: Day.make("2026-03-20"), memo: Memo.make("late") }
        })
      )
      assert.deepStrictEqual(rows(store, "SELECT month, available FROM transactions_category_months ORDER BY month"), [
        { month: february, available: 500000 },
        { month: march, available: -50000 }
      ])
      assert.deepStrictEqual(
        rows(store, "SELECT memo, date FROM transactions_entries WHERE id = '" + transactionId(2) + "'"),
        [{ memo: "late", date: "2026-03-20" }]
      )

      store.commit(
        events.transactionEdited({ id: transactionId(3), changes: { date: Day.make("2026-02-25"), payeeId: tims } })
      )
      assert.deepStrictEqual(rows(store, "SELECT month, available FROM transactions_category_months ORDER BY month"), [
        { month: february, available: 400000 },
        { month: march, available: -50000 }
      ])
      assert.deepStrictEqual(
        rows(store, "SELECT payee_id FROM transactions_entries WHERE id = '" + transactionId(3) + "'"),
        [{ payee_id: tims }]
      )
    })
  )

  it.effect("a change months after the last stored month fills in the months between, carrying what was left", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 1000, ready),
        events.moneyAssigned({ categoryId: rent, month: february, amount: dollars(300) }),
        recorded(2, "2026-05-03", -100, category(rent))
      )
      assert.deepStrictEqual(rows(store, "SELECT month, available FROM transactions_category_months ORDER BY month"), [
        { month: february, available: 300000 },
        { month: march, available: 300000 },
        { month: "2026-04", available: 300000 },
        { month: "2026-05", available: 200000 }
      ])
    })
  )

  it.effect("moving money and applying several amounts change only what was assigned", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 1000, ready),
        events.moneyAssigned({ categoryId: rent, month: february, amount: dollars(300) }),
        events.moneyMoved({ month: february, from: budgeted(rent), to: budgeted(groceries), amount: dollars(50) }),
        events.moneyMoved({ month: february, from: toReady, to: budgeted(groceries), amount: dollars(25) }),
        events.moneyMoved({ month: february, from: budgeted(groceries), to: toReady, amount: dollars(5) })
      )
      assert.deepStrictEqual(
        rows(store, "SELECT category_id, amount FROM transactions_assigned ORDER BY category_id"),
        [
          { category_id: groceries, amount: 70000 },
          { category_id: rent, amount: 250000 }
        ]
      )

      store.commit(
        events.assignmentsApplied({
          month: february,
          amounts: [
            { categoryId: rent, amount: dollars(0) },
            { categoryId: groceries, amount: dollars(10) }
          ]
        })
      )
      assert.deepStrictEqual(monthsTable(store), [
        { month: february, inflows: 1000000, assigned: 10000, overspent: 0, ready_carried: 0, ready: 990000 }
      ])
    })
  )

  it.effect("a transfer records both sides; editing its amount or date moves both; deleting removes both", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      const transfer = events.transferRecorded({
        date: Day.make("2026-02-10"),
        amount: dollars(500),
        memo: Memo.make("to savings"),
        out: { id: transactionId(1), accountId: checking, placement: { _tag: "None" } },
        in: { id: transactionId(2), accountId: savings, placement: { _tag: "None" } }
      })

      store.commit(transfer, transfer)
      assert.deepStrictEqual(
        rows(store, "SELECT account_id, amount, transfer_id FROM transactions_entries ORDER BY amount"),
        [
          { account_id: checking, amount: -500000, transfer_id: transactionId(2) },
          { account_id: savings, amount: 500000, transfer_id: transactionId(1) }
        ]
      )

      store.commit(
        events.transactionEdited({
          id: transactionId(1),
          changes: { amount: dollars(-650), date: Day.make("2026-02-11") }
        }),
        events.transactionMoved({ ids: [transactionId(1)], accountId: savings })
      )
      assert.deepStrictEqual(rows(store, "SELECT account_id, amount, date FROM transactions_entries ORDER BY amount"), [
        { account_id: checking, amount: -650000, date: "2026-02-11" },
        { account_id: savings, amount: 650000, date: "2026-02-11" }
      ])

      store.commit(events.transactionEdited({ id: transactionId(2), changes: { memo: Memo.make("saved up") } }))
      assert.deepStrictEqual(rows(store, "SELECT DISTINCT memo FROM transactions_entries"), [{ memo: "saved up" }])

      store.commit(
        events.transactionDeleted({ ids: [transactionId(1), transactionId(2)] }),
        events.transactionEdited({ id: transactionId(9), changes: {} })
      )
      assert.deepStrictEqual(rows(store, "SELECT id FROM transactions_entries"), [])
    })
  )

  it.effect("money leaving the budget through a transfer is spending in its category", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        events.transferRecorded({
          date: Day.make("2026-02-10"),
          amount: dollars(200),
          memo: Memo.make(""),
          out: { id: transactionId(1), accountId: checking, placement: category(groceries) },
          in: { id: transactionId(2), accountId: savings, placement: { _tag: "None" } }
        })
      )
      assert.deepStrictEqual(rows(store, "SELECT category_id, activity FROM transactions_category_months"), [
        { category_id: groceries, activity: -200000 }
      ])
    })
  )

  it.effect("cleared, uncleared, flagged, approved, moved and reconciled, with reconciled ones left alone", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 100, ready),
        recorded(2, "2026-02-05", -20, category(groceries), { approved: false }),
        recorded(3, "2026-02-20", -30, category(groceries)),
        events.transactionCleared({ ids: [transactionId(1), transactionId(2), transactionId(3)] }),
        events.transactionFlagged({ ids: [transactionId(2)], flag: "red" }),
        events.transactionApproved({ ids: [transactionId(2)] }),
        events.accountReconciled({
          accountId: checking,
          on: Day.make("2026-02-10"),
          balance: dollars(80),
          adjustment: null
        }),
        events.transactionUncleared({ ids: [transactionId(1), transactionId(3)] }),
        events.transactionMoved({ ids: [transactionId(3)], accountId: savings })
      )
      assert.deepStrictEqual(
        rows(store, "SELECT account_id, cleared, flag, approved FROM transactions_entries ORDER BY date"),
        [
          { account_id: checking, cleared: "reconciled", flag: "none", approved: 1 },
          { account_id: checking, cleared: "reconciled", flag: "red", approved: 1 },
          { account_id: savings, cleared: "uncleared", flag: "none", approved: 1 }
        ]
      )

      store.commit(
        events.accountReconciled({
          accountId: savings,
          on: Day.make("2026-02-28"),
          balance: dollars(-35),
          adjustment: {
            id: transactionId(4),
            accountId: savings,
            date: Day.make("2026-02-28"),
            payeeId: null,
            amount: dollars(-5),
            memo: Memo.make("Reconciliation Balance Adjustment"),
            flag: "none",
            cleared: "cleared",
            approved: true,
            externalId: null,
            placement: ready
          }
        })
      )
      assert.deepStrictEqual(
        rows(
          store,
          "SELECT amount, cleared FROM transactions_entries WHERE account_id = '" + savings + "' ORDER BY amount"
        ),
        [
          { amount: -30000, cleared: "uncleared" },
          { amount: -5000, cleared: "reconciled" }
        ]
      )
    })
  )

  it.effect(
    "merging a category moves its money and transactions, and later ones that name it land in the replacement",
    () =>
      Effect.gen(function* () {
        const store = yield* freshStore
        store.commit(
          recorded(1, "2026-02-01", 1000, ready),
          events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(100) }),
          events.moneyAssigned({ categoryId: food, month: february, amount: dollars(50) }),
          events.moneyAssigned({ categoryId: groceries, month: march, amount: dollars(20) }),
          recorded(2, "2026-02-05", -40, {
            _tag: "Split",
            lines: [
              { to: { _tag: "Category", categoryId: groceries }, amount: dollars(-30), memo: Memo.make("") },
              { to: { _tag: "ReadyToAssign" }, amount: dollars(-10), memo: Memo.make("") },
              { to: { _tag: "Category", categoryId: rent }, amount: dollars(-7), memo: Memo.make("") }
            ]
          }),
          events.categoryMerged({ from: groceries, into: food }),
          events.categoryMerged({ from: food, into: food }),
          recorded(3, "2026-02-09", -5, category(groceries)),
          events.transactionEdited({ id: transactionId(3), changes: { placement: category(groceries) } })
        )
        assert.deepStrictEqual(
          rows(store, "SELECT month, category_id, amount FROM transactions_assigned ORDER BY month"),
          [
            { month: february, category_id: food, amount: 150000 },
            { month: march, category_id: food, amount: 20000 }
          ]
        )
        assert.deepStrictEqual(categoryTable(store), [
          { month: february, category_id: rent, assigned: 0, activity: -7000, carried: 0, available: -7000 },
          { month: february, category_id: food, assigned: 150000, activity: -35000, carried: 0, available: 115000 },
          { month: march, category_id: rent, assigned: 0, activity: 0, carried: 0, available: 0 },
          { month: march, category_id: food, assigned: 20000, activity: 0, carried: 115000, available: 135000 }
        ])

        store.commit(
          events.categoryMerged({ from: food, into: rent }),
          recorded(4, "2026-02-10", -1, category(groceries))
        )
        assert.deepStrictEqual(
          rows(store, "SELECT DISTINCT category_id FROM transactions_lines WHERE category_id IS NOT NULL"),
          [{ category_id: rent }]
        )
      })
  )

  it.effect(
    "payees are added once, renamed, and merged, and later transactions with a merged payee land on the one kept",
    () =>
      Effect.gen(function* () {
        const store = yield* freshStore
        store.commit(
          events.payeeAdded({ id: tims, name: Payee.make("TIMS #1234") }),
          events.payeeAdded({ id: tims, name: Payee.make("Retry") }),
          events.payeeAdded({ id: timHortons, name: Payee.make("Tim Hortons") }),
          events.payeeRenamed({ id: timHortons, name: Payee.make("Tim Hortons Coffee") }),
          recorded(1, "2026-02-01", -2, category(food), { payeeId: tims }),
          events.payeesMerged({ into: timHortons, merged: [tims, timHortons] }),
          recorded(2, "2026-02-02", -3, category(food), { payeeId: tims })
        )
        assert.deepStrictEqual(rows(store, "SELECT name, merged_into FROM transactions_payees ORDER BY name"), [
          { name: "TIMS #1234", merged_into: timHortons },
          { name: "Tim Hortons Coffee", merged_into: null }
        ])
        assert.deepStrictEqual(rows(store, "SELECT DISTINCT payee_id FROM transactions_entries"), [
          { payee_id: timHortons }
        ])
      })
  )

  it.effect("a payee is pinned, moved, unpinned and given an icon, and a site's icon is kept once per site", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const image = SiteImage.make("data:image/png;base64,iVBORw0KGgo=")
      store.commit(
        events.payeeAdded({ id: tims, name: Payee.make("Tim Hortons") }),
        events.payeeAdded({ id: timHortons, name: Payee.make("Loblaws") }),
        events.payeePinned({ id: tims, position: 1 }),
        events.payeePinned({ id: timHortons, position: 2 }),
        events.payeePinned({ id: tims, position: 3 }),
        events.payeeUnpinned({ id: timHortons }),
        events.payeeIconSet({ id: tims, icon: { _tag: "Emoji", emoji: Emoji.make("☕") } }),
        events.payeeIconSet({ id: timHortons, icon: { _tag: "Site", domain: Domain.make("loblaws.ca") } }),
        events.siteIconFetched({ domain: Domain.make("loblaws.ca"), image }),
        events.siteIconFetched({ domain: Domain.make("loblaws.ca"), image })
      )
      const before = rows(store, "SELECT name, pinned, icon FROM transactions_payees ORDER BY name")
      store.commit(events.payeeIconSet({ id: tims, icon: null }))

      assert.deepStrictEqual(before, [
        { name: "Loblaws", pinned: null, icon: '{"_tag":"Site","domain":"loblaws.ca"}' },
        { name: "Tim Hortons", pinned: 3, icon: '{"_tag":"Emoji","emoji":"☕"}' }
      ])
      assert.deepStrictEqual(rows(store, "SELECT icon FROM transactions_payees WHERE name = 'Tim Hortons'"), [
        { icon: null }
      ])
      assert.deepStrictEqual(rows(store, "SELECT domain, image FROM transactions_site_icons"), [
        { domain: "loblaws.ca", image }
      ])
    })
  )

  it.effect("each account keeps its cleared and working balance at the end of every month", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 1000, ready),
        recorded(2, "2026-02-14", -40, category(groceries)),
        recorded(3, "2026-03-03", -60, category(groceries)),
        events.transactionCleared({ ids: [transactionId(1), transactionId(2)] }),
        events.transferRecorded({
          date: Day.make("2026-03-10"),
          amount: dollars(200),
          memo: Memo.make(""),
          out: { id: transactionId(4), accountId: checking, placement: { _tag: "None" } },
          in: { id: transactionId(5), accountId: savings, placement: { _tag: "None" } }
        }),
        events.transactionUncleared({ ids: [transactionId(2)] }),
        events.transactionMoved({ ids: [transactionId(3)], accountId: savings }),
        events.transactionDeleted({ ids: [transactionId(4)] }),
        recorded(6, "2026-01-20", 5, ready)
      )
      assert.deepStrictEqual(
        rows(
          store,
          "SELECT account_id, month, cleared, working FROM transactions_account_months ORDER BY account_id, month"
        ),
        [
          { account_id: checking, month: "2026-01", cleared: 0, working: 5000 },
          { account_id: checking, month: "2026-02", cleared: 1000000, working: 965000 },
          { account_id: checking, month: "2026-03", cleared: 1000000, working: 965000 },
          { account_id: savings, month: "2026-03", cleared: 0, working: -60000 }
        ]
      )
    })
  )

  it.effect("a schedule is saved and removed, and each day it is due is entered once, waiting for approval", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      const monthlyRent: Schedule = {
        id: ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000001"),
        accountId: checking,
        payeeId: null,
        amount: dollars(-1800),
        memo: Memo.make("Rent"),
        flag: "none",
        placement: category(rent),
        repeat: { _tag: "Months", every: Every.make(1) },
        start: Day.make("2026-02-01"),
        ends: null
      }

      const entry = (n: number, on: string) =>
        events.scheduledEntered({
          scheduleId: monthlyRent.id,
          on: Day.make(on),
          transaction: {
            id: transactionId(n),
            accountId: checking,
            date: Day.make(on),
            payeeId: null,
            amount: dollars(-1800),
            memo: Memo.make("Rent"),
            flag: "none",
            cleared: "uncleared",
            approved: true,
            externalId: null,
            placement: category(rent)
          }
        })

      store.commit(
        events.scheduleSaved({ schedule: monthlyRent }),
        events.scheduleSaved({ schedule: { ...monthlyRent, memo: Memo.make("Rent, Unit 4") } }),
        entry(1, "2026-02-01"),
        entry(2, "2026-02-01"),
        entry(3, "2026-03-01"),
        events.scheduleRemoved({ id: monthlyRent.id })
      )
      assert.deepStrictEqual(
        rows(store, "SELECT removed, json_extract(data, '$.memo') AS memo FROM transactions_schedules"),
        [{ removed: 1, memo: "Rent, Unit 4" }]
      )
      assert.deepStrictEqual(rows(store, "SELECT date, approved FROM transactions_entries ORDER BY date"), [
        { date: "2026-02-01", approved: 0 },
        { date: "2026-03-01", approved: 0 }
      ])
    })
  )

  it.effect(
    "whatever order transactions are recorded, edited and deleted in, the stored months equal rolling everything again",
    () =>
      Effect.gen(function* () {
        const placement = fc.constantFrom<Placement>(ready, category(groceries), category(rent), { _tag: "None" })

        const day = fc
          .integer({ min: 0, max: 5 })
          .chain((offset) =>
            fc
              .integer({ min: 1, max: 28 })
              .map((date) => Day.make(`${addMonths(february, offset)}-${String(date).padStart(2, "0")}`))
          )

        const amount = fc.integer({ min: -500_000, max: 500_000 }).map(milliunits)

        const step = fc.oneof(
          fc.record({ kind: fc.constant("record" as const), n: fc.nat(6), date: day, amount, placement }),
          fc.record({ kind: fc.constant("edit" as const), n: fc.nat(6), date: day, amount, placement }),
          fc.record({ kind: fc.constant("delete" as const), n: fc.nat(6) }),
          fc.record({ kind: fc.constant("clear" as const), n: fc.nat(6), on: fc.boolean() }),
          fc.record({ kind: fc.constant("move" as const), n: fc.nat(6), to: fc.constantFrom(checking, savings) }),
          fc.record({
            kind: fc.constant("assign" as const),
            month: fc.integer({ min: 0, max: 5 }).map((offset) => addMonths(february, offset)),
            categoryId: fc.constantFrom(groceries, rent),
            amount
          })
        )

        const checks = yield* Effect.forEach(
          fc.sample(fc.array(step, { maxLength: 25 }), 15),
          Effect.fnUntraced(function* (steps) {
            const store = yield* freshStore
            steps.forEach((change) => {
              switch (change.kind) {
                case "record":
                  return store.commit(recorded(change.n, change.date, change.amount / 1000, change.placement))
                case "edit":
                  return store.commit(
                    events.transactionEdited({
                      id: transactionId(change.n),
                      changes: { date: change.date, amount: change.amount, placement: change.placement }
                    })
                  )
                case "delete":
                  return store.commit(events.transactionDeleted({ ids: [transactionId(change.n)] }))
                case "clear":
                  return store.commit(
                    change.on
                      ? events.transactionCleared({ ids: [transactionId(change.n)] })
                      : events.transactionUncleared({ ids: [transactionId(change.n)] })
                  )
                case "move":
                  return store.commit(events.transactionMoved({ ids: [transactionId(change.n)], accountId: change.to }))
                case "assign":
                  return store.commit(
                    events.moneyAssigned({ categoryId: change.categoryId, month: change.month, amount: change.amount })
                  )
              }
            })
            const entries = rows(store, "SELECT date, amount, placement FROM transactions_entries")

            return { store, entries }
          })
        )

        checks.forEach(({ store }) => {
          assert.deepStrictEqual(
            rows(
              store,
              "SELECT a.account_id, a.month, a.working, a.cleared FROM transactions_account_months a WHERE a.working != (SELECT COALESCE(SUM(e.amount), 0) FROM transactions_entries e WHERE e.account_id = a.account_id AND e.month <= a.month) OR a.cleared != (SELECT COALESCE(SUM(e.amount), 0) FROM transactions_entries e WHERE e.account_id = a.account_id AND e.month <= a.month AND e.cleared != 'uncleared')"
            ),
            []
          )
          const stored = monthsTable(store)

          const allLines = linesFrom(rows(store, "SELECT month, category_id, amount FROM transactions_lines")).map(
            (row) => ({
              month: row.month,
              categoryId: row.category_id,
              amount: row.amount
            })
          )

          const assigned = assignedFrom(
            rows(store, "SELECT month, category_id, amount FROM transactions_assigned")
          ).map((row) => ({ month: row.month, categoryId: row.category_id, amount: row.amount }))

          const first = stored[0]
          const last = stored.at(-1)

          if (first === undefined || last === undefined) return

          const fresh = rollup(
            monthEntries(allLines, assigned, Month.make(String(first["month"])), Month.make(String(last["month"])))
          )

          assert.deepStrictEqual(
            stored.map((row) => [row["month"], row["ready"], row["overspent"]]),
            fresh.map((month) => [month.month, month.readyToAssign, month.overspent])
          )
        })
        assert.isTrue(linesOf(Day.make("2026-02-01"), dollars(1), ready).length === 1)
      }),
    30_000
  )
})

describe("credit card events", () => {
  const visa = AccountId.make("01900000-0000-7000-8000-a000000000c1")
  const visaPayment = CategoryId.make("01900000-0000-7000-8000-c000000000c1")

  const cardMonths = (store: Effect.Success<typeof freshStore>) =>
    rows(
      store,
      "SELECT month, category_id, activity, available, credit_overspent FROM transactions_category_months ORDER BY month, category_id"
    ).filter((row) => row["category_id"] === groceries || row["category_id"] === visaPayment)

  it.effect("spending on a card moves what its category covers into the payment category, and the rest is debt", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        events.cardOpened({ accountId: visa, paymentCategoryId: visaPayment }),
        recorded(1, "2026-02-01", 1000, ready),
        events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(100) }),
        recorded(2, "2026-02-05", -60, category(groceries), { accountId: visa }),
        recorded(3, "2026-02-12", -70, category(groceries), { accountId: visa }),
        recorded(4, "2026-03-02", 0, ready)
      )

      assert.deepStrictEqual(cardMonths(store), [
        {
          month: february,
          category_id: groceries,
          activity: dollars(-130),
          available: dollars(-30),
          credit_overspent: dollars(30)
        },
        {
          month: february,
          category_id: visaPayment,
          activity: dollars(100),
          available: dollars(100),
          credit_overspent: 0
        },
        { month: march, category_id: groceries, activity: 0, available: 0, credit_overspent: 0 },
        { month: march, category_id: visaPayment, activity: 0, available: dollars(100), credit_overspent: 0 }
      ])
      assert.deepStrictEqual(rows(store, "SELECT month, overspent, ready FROM transactions_months ORDER BY month"), [
        { month: february, overspent: 0, ready: dollars(900) },
        { month: march, overspent: 0, ready: dollars(900) }
      ])
    })
  )

  it.effect("a card opened after its spending was recorded takes that spending in, and removing it gives it back", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        recorded(1, "2026-02-01", 1000, ready),
        events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(100) }),
        recorded(2, "2026-02-05", -60, category(groceries), { accountId: visa })
      )
      const before = cardMonths(store)
      store.commit(events.cardOpened({ accountId: visa, paymentCategoryId: visaPayment }))
      const opened = cardMonths(store)
      store.commit(events.cardRemoved({ accountId: visa }))

      assert.deepStrictEqual(before, [
        { month: february, category_id: groceries, activity: dollars(-60), available: dollars(40), credit_overspent: 0 }
      ])
      assert.deepStrictEqual(opened, [
        {
          month: february,
          category_id: groceries,
          activity: dollars(-60),
          available: dollars(40),
          credit_overspent: 0
        },
        {
          month: february,
          category_id: visaPayment,
          activity: dollars(60),
          available: dollars(60),
          credit_overspent: 0
        }
      ])
      assert.deepStrictEqual(cardMonths(store), before)
    })
  )
})
