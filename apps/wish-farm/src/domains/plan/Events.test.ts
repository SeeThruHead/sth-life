import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { freshStore, rows } from "../../../test/live.ts"
import { ExpenseId, IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { events } from "./Events.ts"
import { TreatShare } from "./Allocation.ts"
import { ExpenseName } from "./Expense.ts"
import { DayOfMonth, IncomeName, LumpSumName } from "./Income.ts"
import { Priority, WishName } from "./Wish.ts"

const day = Day.make
const expenseId = ExpenseId.make("01900000-0000-7000-8000-e00000000001")
const wishId = WishId.make("01900000-0000-7000-8000-a00000000001")
const lumpSumId = LumpSumId.make("01900000-0000-7000-8000-c00000000001")

const rent = {
  id: expenseId,
  name: ExpenseName.make("Rent"),
  kind: "bill" as const,
  cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(1140) }] as const,
  startsOn: day("2026-01-01")
}

describe("plan events", () => {
  it.effect("the latest pay schedule, cash count and allocation replace the earlier ones", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(
        events.payScheduleSet({
          schedule: {
            cadence: { _tag: "SemiMonthly" },
            landing: "dayBefore",
            amounts: [{ from: day("2026-01-01"), net: dollars(6800) }]
          }
        }),
        events.payScheduleSet({
          schedule: {
            cadence: { _tag: "SemiMonthly" },
            landing: "dayBefore",
            amounts: [{ from: day("2026-10-16"), net: dollars(7312.73) }]
          }
        }),
        events.cashCounted({ cash: signedDollars(100), floor: dollars(0), countedOn: day("2026-10-23") }),
        events.cashCounted({ cash: signedDollars(250), floor: dollars(500), countedOn: day("2026-10-24") }),
        events.allocationSet({ allocation: { treatShare: TreatShare.make(50), borrowLimit: dollars(100) } }),
        events.allocationSet({ allocation: { treatShare: TreatShare.make(60), borrowLimit: dollars(500) } })
      )

      assert.deepStrictEqual(rows(store, "SELECT key, data FROM plan_settings ORDER BY key"), [
        { key: "allocation", data: '{"treatShare":60,"borrowLimit":50000}' },
        { key: "cash", data: '{"cash":25000,"floor":50000,"countedOn":"2026-10-24"}' },
        {
          key: "schedule",
          data: '{"cadence":{"_tag":"SemiMonthly"},"landing":"dayBefore","amounts":[{"from":"2026-10-16","net":731273}]}'
        }
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("expenses and lump sums are saved in place and removed; a closed wish keeps its row with the day", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const lump = { id: lumpSumId, name: LumpSumName.make("Bonus"), amount: dollars(6777), day: day("2027-04-15") }

      const Tablet = {
        id: wishId,
        name: WishName.make("Tablet"),
        cost: { _tag: "Fixed" as const, amount: dollars(1700) },
        priority: Priority.make(1),
        after: []
      }

      store.commit(
        events.expenseSaved({ expense: rent }),
        events.expenseSaved({ expense: { ...rent, endsOn: day("2027-05-31") } }),
        events.lumpSumAdded({ lumpSum: lump }),
        events.lumpSumRemoved({ id: lumpSumId }),
        events.wishSaved({ wish: Tablet }),
        events.wishClosed({ id: wishId, on: day("2026-11-02"), outcome: "bought" })
      )

      assert.lengthOf(rows(store, "SELECT id FROM plan_lump_sums"), 0)
      assert.include(String(rows(store, "SELECT data FROM plan_expenses")[0]?.["data"]), '"endsOn":"2027-05-31"')
      assert.deepStrictEqual(rows(store, "SELECT id, closed_on FROM plan_wishes"), [
        { id: wishId, closed_on: "2026-11-02" }
      ])

      store.commit(events.expenseRemoved({ id: expenseId }))
      assert.lengthOf(rows(store, "SELECT id FROM plan_expenses"), 0)
    }).pipe(Effect.scoped)
  )

  it.effect("income is saved in place and removed, and clearing the older pay schedule leaves cash alone", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      const gig = {
        id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
        name: IncomeName.make("Gig"),
        cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(9) },
        landing: "onTheDay" as const,
        amounts: [{ from: day("2026-01-01"), amount: dollars(192.34) }] as const,
        startsOn: day("2026-01-01")
      }

      const employer = {
        ...gig,
        id: IncomeId.make("01900000-0000-7000-8000-b00000000002"),
        name: IncomeName.make("Employer")
      }

      store.commit(
        events.payScheduleSet({
          schedule: {
            cadence: { _tag: "SemiMonthly" },
            landing: "dayBefore",
            amounts: [{ from: day("2026-01-01"), net: dollars(6800) }]
          }
        }),
        events.cashCounted({ cash: signedDollars(250), floor: dollars(500), countedOn: day("2026-10-24") }),
        events.incomeSaved({ income: gig }),
        events.incomeSaved({ income: { ...gig, endsOn: day("2027-12-31") } }),
        events.incomeSaved({ income: employer }),
        events.incomeRemoved({ id: employer.id }),
        events.payScheduleCleared({})
      )

      assert.deepStrictEqual(rows(store, "SELECT key FROM plan_settings ORDER BY key"), [{ key: "cash" }])
      assert.deepStrictEqual(rows(store, "SELECT id, closed_on FROM plan_incomes"), [{ id: gig.id, closed_on: null }])
      assert.include(String(rows(store, "SELECT data FROM plan_incomes")[0]?.["data"]), '"endsOn":"2027-12-31"')
    }).pipe(Effect.scoped)
  )

  it.effect(
    "each pick is kept by the line it settles, and the latest tagged purchases left unmatched replace the last",
    () =>
      Effect.gen(function* () {
        const store = yield* freshStore
        const seen = { lineId: "t1", day: day("2026-10-20"), amount: signedDollars(30), memo: "#wf emergency" }

        store.commit(
          events.purchasePicked({ lineId: "t1", wishId }),
          events.purchasePicked({ lineId: "t1", wishId }),
          events.purchasePicked({ lineId: "t2", wishId }),
          events.taggedPurchasesSeen({ unmatched: [seen] }),
          events.taggedPurchasesSeen({ unmatched: [] })
        )

        assert.deepStrictEqual(rows(store, "SELECT key, data FROM plan_settings ORDER BY key"), [
          { key: "pick:t1", data: JSON.stringify({ lineId: "t1", wishId }) },
          { key: "pick:t2", data: JSON.stringify({ lineId: "t2", wishId }) },
          { key: "unmatched", data: "[]" }
        ])
      }).pipe(Effect.scoped)
  )
})
