import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import * as undo from "../../../test/undo.ts"
import { AccountId, CategoryId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { events } from "./Events.ts"
import type { Placement, Recorded } from "./Ledger.ts"
import { reverse } from "./Reversal.ts"
import { Every } from "./Schedule.ts"
import type { Schedule } from "./Schedule.ts"
import { Domain, Emoji, SiteImage } from "./QuickEntry.ts"
import { Memo, Payee } from "./Transaction.ts"

const checking = AccountId.make("01900000-0000-7000-8000-a00000000001")
const savings = AccountId.make("01900000-0000-7000-8000-a00000000002")
const groceries = CategoryId.make("01900000-0000-7000-8000-c00000000001")
const rent = CategoryId.make("01900000-0000-7000-8000-c00000000002")
const food = CategoryId.make("01900000-0000-7000-8000-c00000000003")
const snacks = CategoryId.make("01900000-0000-7000-8000-c00000000004")
const tims = PayeeId.make("01900000-0000-7000-8000-d00000000001")
const timHortons = PayeeId.make("01900000-0000-7000-8000-d00000000002")
const timmies = PayeeId.make("01900000-0000-7000-8000-d00000000003")
const february = Month.make("2026-02")
const march = Month.make("2026-03")

const transactionId = (n: number) => TransactionId.make(`01900000-0000-7000-8000-${String(700000000000 + n)}`)

const category = (categoryId: CategoryId): Placement => ({ _tag: "Category", categoryId })
const ready: Placement = { _tag: "ReadyToAssign" }

const transaction = (n: number, date: string, amount: number, placement: Placement, extra: Partial<Recorded> = {}) => ({
  id: transactionId(n),
  accountId: checking,
  date: Day.make(date),
  payeeId: null,
  amount: dollars(amount),
  memo: Memo.make(""),
  flag: "none" as const,
  cleared: "uncleared" as const,
  approved: true,
  externalId: null,
  placement,
  ...extra
})

const recorded = (n: number, date: string, amount: number, placement: Placement, extra: Partial<Recorded> = {}) =>
  events.transactionRecorded({ transaction: transaction(n, date, amount, placement, extra) })

const transfer = (out: number, incoming: number) =>
  events.transferRecorded({
    date: Day.make("2026-02-10"),
    amount: dollars(500),
    memo: Memo.make("to savings"),
    out: { id: transactionId(out), accountId: checking, placement: { _tag: "None" } },
    in: { id: transactionId(incoming), accountId: savings, placement: { _tag: "None" } }
  })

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

const income = recorded(1, "2026-02-01", 3000, ready)

const roundTrip = undo.roundTrip(reverse)

const nothingToUndo = undo.nothingToUndo(reverse)

const nothingThere = () => []

const budgeted = [
  income,
  events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(400) }),
  events.moneyAssigned({ categoryId: rent, month: february, amount: dollars(1000) }),
  recorded(2, "2026-02-14", -150, category(groceries)),
  recorded(3, "2026-03-02", -80, category(groceries))
]

describe("undoing transactions events", () => {
  it.effect("assigning puts back the amount that was there, or none", () =>
    Effect.gen(function* () {
      yield* roundTrip(budgeted, [
        events.moneyAssigned({ categoryId: groceries, month: february, amount: dollars(250) })
      ])
      yield* roundTrip(budgeted, [
        events.moneyAssigned({ categoryId: groceries, month: march, amount: dollars(120) }),
        events.moneyAssigned({ categoryId: groceries, month: march, amount: dollars(90) })
      ])
      yield* roundTrip(budgeted, [
        events.assignmentsApplied({
          month: february,
          amounts: [
            { categoryId: groceries, amount: dollars(10) },
            { categoryId: food, amount: dollars(60) }
          ]
        })
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("moving money moves it back, between categories and Ready to Assign", () =>
    roundTrip(budgeted, [
      events.moneyMoved({
        month: february,
        from: { _tag: "Category", categoryId: rent },
        to: { _tag: "Category", categoryId: groceries },
        amount: dollars(75)
      }),
      events.moneyMoved({
        month: february,
        from: { _tag: "ReadyToAssign" },
        to: { _tag: "Category", categoryId: snacks },
        amount: dollars(20)
      })
    ]).pipe(Effect.scoped)
  )

  it.effect("a recorded transaction or transfer is deleted again, and a deleted one comes back exactly as it was", () =>
    Effect.gen(function* () {
      yield* roundTrip(budgeted, [recorded(9, "2026-02-20", -42, category(rent))])
      yield* roundTrip(budgeted, [transfer(10, 11)])
      yield* roundTrip(
        [
          ...budgeted,
          transfer(10, 11),
          events.transactionCleared({ ids: [transactionId(2), transactionId(11)] }),
          events.transactionFlagged({ ids: [transactionId(2)], flag: "purple" }),
          events.accountReconciled({
            accountId: checking,
            on: Day.make("2026-02-28"),
            balance: dollars(0),
            adjustment: null
          })
        ],
        [events.transactionDeleted({ ids: [transactionId(2), transactionId(10)] })]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("an edit puts back only what it changed, on both sides of a transfer", () =>
    Effect.gen(function* () {
      yield* roundTrip(
        [...budgeted, events.payeeAdded({ id: tims, name: Payee.make("Tims") })],
        [
          events.transactionEdited({
            id: transactionId(2),
            changes: {
              date: Day.make("2026-03-20"),
              payeeId: tims,
              amount: dollars(-175),
              memo: Memo.make("big shop"),
              placement: category(food)
            }
          })
        ]
      )
      yield* roundTrip(
        [...budgeted, transfer(10, 11)],
        [events.transactionEdited({ id: transactionId(11), changes: { amount: dollars(650) } })]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("clearing, flagging, approving and moving put back each transaction's own earlier state", () =>
    Effect.gen(function* () {
      const marked = [
        ...budgeted,
        transfer(10, 11),
        events.transactionCleared({ ids: [transactionId(2)] }),
        events.transactionFlagged({ ids: [transactionId(3)], flag: "red" }),
        events.scheduledEntered({
          scheduleId: monthlyRent.id,
          on: Day.make("2026-02-01"),
          transaction: transaction(12, "2026-02-01", -1800, category(rent))
        })
      ]

      const all = [transactionId(1), transactionId(2), transactionId(3), transactionId(12)]
      yield* roundTrip(marked, [events.transactionCleared({ ids: all })])
      yield* roundTrip(marked, [events.transactionUncleared({ ids: all })])
      yield* roundTrip(marked, [events.transactionFlagged({ ids: all, flag: "blue" })])
      yield* roundTrip(marked, [events.transactionApproved({ ids: all })])
      yield* roundTrip(marked, [events.transactionUnapproved({ ids: all })])
      yield* roundTrip(marked, [events.transactionMoved({ ids: [...all, transactionId(10)], accountId: savings })])
    }).pipe(Effect.scoped)
  )

  it.effect("reconciling is reverted to cleared, its adjustment removed", () =>
    Effect.gen(function* () {
      const cleared = [...budgeted, events.transactionCleared({ ids: [transactionId(1), transactionId(2)] })]
      yield* roundTrip(cleared, [
        events.accountReconciled({
          accountId: checking,
          on: Day.make("2026-02-28"),
          balance: dollars(2800),
          adjustment: transaction(20, "2026-02-28", -50, ready, { cleared: "reconciled" })
        })
      ])
      yield* roundTrip(cleared, [
        events.accountReconciled({
          accountId: checking,
          on: Day.make("2026-02-28"),
          balance: dollars(2850),
          adjustment: null
        })
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("a merged category splits back out: its transactions, its assigned money and what pointed at it", () =>
    roundTrip(
      [
        ...budgeted,
        events.moneyAssigned({ categoryId: food, month: february, amount: dollars(70) }),
        events.moneyAssigned({ categoryId: food, month: march, amount: dollars(30) }),
        events.categoryMerged({ from: snacks, into: groceries }),
        recorded(4, "2026-02-21", -12, {
          _tag: "Split",
          lines: [
            { to: { _tag: "Category", categoryId: groceries }, amount: dollars(-5), memo: Memo.make("") },
            { to: { _tag: "Category", categoryId: rent }, amount: dollars(-7), memo: Memo.make("") }
          ]
        })
      ],
      [events.categoryMerged({ from: groceries, into: food })]
    ).pipe(Effect.scoped)
  )

  it.effect("merged payees split back out, their transactions with their own payee again", () =>
    roundTrip(
      [
        ...budgeted,
        events.payeeAdded({ id: tims, name: Payee.make("TIMS #1234") }),
        events.payeeAdded({ id: timHortons, name: Payee.make("Tim Hortons") }),
        events.payeeAdded({ id: timmies, name: Payee.make("Timmies") }),
        events.payeesMerged({ into: tims, merged: [timmies] }),
        events.transactionEdited({ id: transactionId(2), changes: { payeeId: tims } })
      ],
      [events.payeesMerged({ into: timHortons, merged: [tims, timHortons] })]
    ).pipe(Effect.scoped)
  )

  it.effect("a payee's earlier name comes back", () =>
    roundTrip(
      [events.payeeAdded({ id: tims, name: Payee.make("TIMS #1234") })],
      [events.payeeRenamed({ id: tims, name: Payee.make("Tim Hortons") })]
    ).pipe(Effect.scoped)
  )

  it.effect("a pin, an unpin, an icon and a fetched site icon each go back to what they were", () =>
    Effect.gen(function* () {
      const added = [events.payeeAdded({ id: tims, name: Payee.make("Tim Hortons") })]
      const pinned = [...added, events.payeePinned({ id: tims, position: 2 })]
      const site = Domain.make("timhortons.ca")
      const image = SiteImage.make("data:image/png;base64,iVBORw0KGgo=")
      const fetched = [...added, events.siteIconFetched({ domain: site, image })]
      yield* roundTrip(added, [events.payeePinned({ id: tims, position: 1 })])
      yield* roundTrip(pinned, [events.payeePinned({ id: tims, position: 5 })])
      yield* roundTrip(pinned, [events.payeeUnpinned({ id: tims })])
      yield* roundTrip(added, [events.payeeIconSet({ id: tims, icon: { _tag: "Emoji", emoji: Emoji.make("☕") } })])
      yield* roundTrip(
        [...added, events.payeeIconSet({ id: tims, icon: { _tag: "Site", domain: site } })],
        [events.payeeIconSet({ id: tims, icon: null })]
      )
      yield* roundTrip(fetched, [
        events.siteIconFetched({ domain: site, image: SiteImage.make("data:image/png;base64,AAAA") })
      ])
      yield* nothingToUndo(added, [events.payeeUnpinned({ id: tims })])
      yield* nothingToUndo(added, [events.siteIconFetched({ domain: site, image })])
    }).pipe(Effect.scoped)
  )

  it.effect("a card opened, moved to another payment category or removed goes back to what it was", () =>
    Effect.gen(function* () {
      const visa = AccountId.make("01900000-0000-7000-8000-0000000000c1")
      const visaPayment = CategoryId.make("01900000-0000-7000-8000-0000000000c2")
      const other = CategoryId.make("01900000-0000-7000-8000-0000000000c3")
      const opened = [...budgeted, events.cardOpened({ accountId: visa, paymentCategoryId: visaPayment })]
      yield* roundTrip(budgeted, [events.cardOpened({ accountId: visa, paymentCategoryId: visaPayment })])
      yield* roundTrip(opened, [events.cardOpened({ accountId: visa, paymentCategoryId: other })])
      yield* roundTrip(opened, [events.cardRemoved({ accountId: visa })])
      yield* nothingToUndo(budgeted, [events.cardRemoved({ accountId: visa })])
    }).pipe(Effect.scoped)
  )

  it.effect("a schedule saved, changed, removed or entered goes back to what it was", () =>
    Effect.gen(function* () {
      const saved = [...budgeted, events.scheduleSaved({ schedule: monthlyRent })]
      yield* roundTrip(budgeted, [events.scheduleSaved({ schedule: monthlyRent })])
      yield* roundTrip(saved, [events.scheduleSaved({ schedule: { ...monthlyRent, memo: Memo.make("Rent, Unit 4") } })])
      yield* roundTrip(saved, [events.scheduleRemoved({ id: monthlyRent.id })])
      yield* roundTrip(
        [...saved, events.scheduleRemoved({ id: monthlyRent.id })],
        [events.scheduleSaved({ schedule: monthlyRent })]
      )
      yield* roundTrip(saved, [
        events.scheduledEntered({
          scheduleId: monthlyRent.id,
          on: Day.make("2026-02-01"),
          transaction: transaction(12, "2026-02-01", -1800, category(rent), { approved: false })
        })
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("a change that changed nothing leaves nothing to undo", () =>
    Effect.gen(function* () {
      const entered = events.scheduledEntered({
        scheduleId: monthlyRent.id,
        on: Day.make("2026-02-01"),
        transaction: transaction(12, "2026-02-01", -1800, category(rent))
      })

      yield* nothingToUndo(budgeted, [recorded(2, "2026-02-14", -150, category(groceries))])
      yield* nothingToUndo(budgeted, [events.transactionDeleted({ ids: [transactionId(99)] })])
      yield* nothingToUndo(budgeted, [events.transactionsRestored({ entries: [] })])
      yield* nothingToUndo(budgeted, [events.transactionEdited({ id: transactionId(99), changes: {} })])
      yield* nothingToUndo(budgeted, [events.transactionUncleared({ ids: [transactionId(2)] })])
      yield* nothingToUndo(budgeted, [events.transactionApproved({ ids: [transactionId(2)] })])
      yield* nothingToUndo(budgeted, [
        events.accountReconciled({
          accountId: savings,
          on: Day.make("2026-02-28"),
          balance: dollars(0),
          adjustment: null
        })
      ])
      yield* nothingToUndo(
        [...budgeted, events.transactionCleared({ ids: [transactionId(2)] })],
        [
          events.accountReconciled({
            accountId: savings,
            on: Day.make("2026-02-28"),
            balance: dollars(0),
            adjustment: transaction(2, "2026-02-14", -150, category(groceries))
          })
        ]
      )
      yield* nothingToUndo(budgeted, [events.categoryMerged({ from: groceries, into: groceries })])
      yield* nothingToUndo(budgeted, [events.payeesMerged({ into: tims, merged: [tims] })])
      yield* nothingToUndo(budgeted, [events.payeeAdded({ id: tims, name: Payee.make("Tims") })])
      yield* nothingToUndo(budgeted, [events.scheduleRemoved({ id: monthlyRent.id })])
      yield* nothingToUndo([...budgeted, entered], [entered])
      yield* nothingToUndo(budgeted, [
        events.scheduledUnentered({
          scheduleId: monthlyRent.id,
          on: Day.make("2026-02-01"),
          transactionId: transactionId(12)
        })
      ])
    }).pipe(Effect.scoped)
  )

  it("an event whose details don't read, or that has no reversal, reverses to nothing", () => {
    assert.deepStrictEqual(reverse(nothingThere, { name: "v1.MoneyAssigned", args: { amount: "lots" } }), [])
    assert.deepStrictEqual(reverse(nothingThere, { name: "v1.Unknown", args: {} }), [])
  })
})
