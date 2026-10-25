import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { Day, addDays } from "@sth-life/kernel/Day.ts"
import { AccountId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { DayOfMonth, Every, dueBetween, entriesDue, nextOn } from "./Schedule.ts"
import type { Repeat, Schedule } from "./Schedule.ts"
import { Memo } from "./Transaction.ts"

const day = Day.make

const schedule = (repeat: Repeat, start: string, ends: string | null = null): Schedule => ({
  id: ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000001"),
  accountId: AccountId.make("01900000-0000-7000-8000-a00000000001"),
  payeeId: null,
  amount: dollars(-1800),
  memo: Memo.make(""),
  flag: "none",
  placement: { _tag: "None" },
  repeat,
  start: day(start),
  ends: ends === null ? null : day(ends)
})

const days = (...texts: ReadonlyArray<string>) => texts.map((text) => day(text))

describe("Schedule", () => {
  it("a one-off is due once, on its day", () => {
    const once = schedule({ _tag: "Once" }, "2026-03-05")
    assert.deepStrictEqual(dueBetween(once, null, day("2026-12-31")), days("2026-03-05"))
    assert.deepStrictEqual(dueBetween(once, null, day("2026-03-04")), [])
    assert.deepStrictEqual(dueBetween(once, day("2026-03-05"), day("2026-12-31")), [])
  })

  it("every few days and every few weeks count from the first day", () => {
    assert.deepStrictEqual(
      dueBetween(schedule({ _tag: "Days", every: Every.make(3) }, "2026-02-01"), null, day("2026-02-10")),
      days("2026-02-01", "2026-02-04", "2026-02-07", "2026-02-10")
    )
    assert.deepStrictEqual(
      dueBetween(schedule({ _tag: "Weeks", every: Every.make(2) }, "2026-02-06"), null, day("2026-03-31")),
      days("2026-02-06", "2026-02-20", "2026-03-06", "2026-03-20")
    )
  })

  it("monthly and yearly keep their day, falling on the last day of a shorter month", () => {
    assert.deepStrictEqual(
      dueBetween(schedule({ _tag: "Months", every: Every.make(1) }, "2026-01-31"), null, day("2026-04-30")),
      days("2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30")
    )
    assert.deepStrictEqual(
      dueBetween(schedule({ _tag: "Months", every: Every.make(12) }, "2024-02-29"), null, day("2028-03-01")),
      days("2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29")
    )
  })

  it("twice a month falls on its two days, the later one at the month's end when it is short", () => {
    assert.deepStrictEqual(
      dueBetween(
        schedule({ _tag: "TwiceAMonth", first: DayOfMonth.make(15), second: DayOfMonth.make(31) }, "2026-02-01"),
        null,
        day("2026-03-31")
      ),
      days("2026-02-15", "2026-02-28", "2026-03-15", "2026-03-31")
    )
    assert.deepStrictEqual(
      dueBetween(
        schedule({ _tag: "TwiceAMonth", first: DayOfMonth.make(31), second: DayOfMonth.make(1) }, "2026-02-10"),
        null,
        day("2026-03-01")
      ),
      days("2026-02-28", "2026-03-01")
    )
  })

  it("nothing is due after the end date, and the next one comes after the last entered", () => {
    const rent = schedule({ _tag: "Months", every: Every.make(1) }, "2026-01-01", "2026-03-01")
    assert.deepStrictEqual(dueBetween(rent, day("2026-01-01"), day("2026-12-31")), days("2026-02-01", "2026-03-01"))
    assert.strictEqual(nextOn(rent, day("2026-02-01")), day("2026-03-01"))
    assert.strictEqual(nextOn(rent, day("2026-03-01")), undefined)
    assert.strictEqual(nextOn(rent, null), day("2026-01-01"))
  })

  it("what is due is in order, never repeated, never before the start or after the last day asked", () => {
    const repeat = fc.oneof(
      fc.constant<Repeat>({ _tag: "Once" }),
      fc.integer({ min: 1, max: 40 }).map((every): Repeat => ({ _tag: "Days", every: Every.make(every) })),
      fc.integer({ min: 1, max: 8 }).map((every): Repeat => ({ _tag: "Weeks", every: Every.make(every) })),
      fc.integer({ min: 1, max: 24 }).map((every): Repeat => ({ _tag: "Months", every: Every.make(every) })),
      fc.tuple(fc.integer({ min: 1, max: 31 }), fc.integer({ min: 1, max: 31 })).map(([first, second]): Repeat => ({
        _tag: "TwiceAMonth",
        first: DayOfMonth.make(first),
        second: DayOfMonth.make(second)
      }))
    )
    const offset = fc.integer({ min: 0, max: 900 })
    fc.assert(
      fc.property(repeat, offset, offset, (given, start, span) => {
        const first = addDays(day("2025-01-01"), start)
        const through = addDays(first, span)
        const due = dueBetween(schedule(given, first), null, through)

        return due.every((entry, index) => {
          const before = due[index - 1]
          if (entry < first) return false
          if (entry > through) return false

          return before === undefined || before < entry
        })
      })
    )
  })
})

const id = (on: Day) => TransactionId.make(`01900000-0000-7000-8000-${on.replaceAll("-", "").padStart(12, "9")}`)

describe("entering what is due", () => {
  it("every day due since the last entry, up to today, becomes an unapproved transaction with its own id", () => {
    const rent = schedule({ _tag: "Months", every: Every.make(1) }, "2026-01-01")
    const due = entriesDue(rent, day("2026-01-01"), day("2026-03-15"), id)

    assert.deepStrictEqual(
      due.map((entry) => [entry.on, entry.transaction.date, entry.transaction.approved, entry.transaction.cleared]),
      [
        [day("2026-02-01"), day("2026-02-01"), false, "uncleared"],
        [day("2026-03-01"), day("2026-03-01"), false, "uncleared"]
      ]
    )
    assert.deepStrictEqual(
      due.map((entry) => entry.transaction.id),
      [id(day("2026-02-01")), id(day("2026-03-01"))]
    )
    assert.deepStrictEqual(entriesDue(rent, day("2026-03-01"), day("2026-03-15"), id), [])
  })
})
