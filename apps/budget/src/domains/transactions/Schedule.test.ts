import { assert, describe, it } from "@effect/vitest"
import { Option } from "effect"
import * as fc from "fast-check"
import { Day, addDays } from "@sth-life/kernel/Day.ts"
import { AccountId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import {
  DayOfMonth,
  Every,
  ScheduleNotFound,
  ScheduleNotInFuture,
  dueBetween,
  enteredOn,
  entryOn,
  nextOn,
  repeatChoiceFrom,
  repeatChoices,
  repeatOf,
  repeatText,
  scheduleStartProblem,
  startsInFuture,
  upcomingOf
} from "./Schedule.ts"
import type { Repeat, Schedule } from "./Schedule.ts"
import { Memo, Payee } from "./Transaction.ts"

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

describe("entering an occurrence", () => {
  it("becomes an unapproved, uncleared transaction for the schedule's account and amount, on the date given", () => {
    const rent = schedule({ _tag: "Months", every: Every.make(1) }, "2026-01-01")
    const id = TransactionId.make("01900000-0000-7000-8000-e00000000001")
    const entry = entryOn(rent, day("2026-02-01"), id, day("2026-01-20"))

    assert.deepStrictEqual(
      [entry.scheduleId, entry.on, entry.transaction.id, entry.transaction.date, entry.transaction.amount],
      [rent.id, day("2026-02-01"), id, day("2026-01-20"), dollars(-1800)]
    )
    assert.deepStrictEqual([entry.transaction.approved, entry.transaction.cleared], [false, "uncleared"])
  })
})

describe("when a schedule may start", () => {
  it("only after today, and a schedule for today or earlier is refused with a message for the person", () => {
    assert.deepStrictEqual(
      [startsInFuture(day("2026-03-02"), day("2026-03-01")), startsInFuture(day("2026-03-01"), day("2026-03-01"))],
      [true, false]
    )
    assert.strictEqual(new ScheduleNotInFuture({ start: day("2026-03-01") }).message, "A schedule starts after today")
    assert.deepStrictEqual(
      [
        scheduleStartProblem(day("2026-03-02"), day("2026-03-01")),
        scheduleStartProblem(day("2026-02-28"), day("2026-03-01"))
      ],
      [Option.none(), Option.some("A schedule starts after today")]
    )
  })
})

describe("choosing and reading a repeat", () => {
  it("each choice in the editor is a repeat that reads back as its label, and an unknown choice doesn't repeat", () => {
    assert.deepStrictEqual(
      repeatChoices.map(([choice, label]) => [repeatText(repeatOf(choice)), label]),
      [
        ["Once", "Doesn't repeat"],
        ["Every week", "Every week"],
        ["Every 2 weeks", "Every 2 weeks"],
        ["Every month", "Every month"],
        ["Every year", "Every year"]
      ]
    )
    assert.deepStrictEqual(
      [
        repeatText({ _tag: "Days", every: Every.make(1) }),
        repeatText({ _tag: "Days", every: Every.make(3) }),
        repeatText({ _tag: "Months", every: Every.make(2) }),
        repeatText({ _tag: "TwiceAMonth", first: DayOfMonth.make(1), second: DayOfMonth.make(15) })
      ],
      ["Every day", "Every 3 days", "Every 2 months", "Twice a month"]
    )
    assert.deepStrictEqual([repeatChoiceFrom("monthly"), repeatChoiceFrom("hourly")], ["monthly", "never"])
  })
})

describe("what is coming up", () => {
  it("each schedule shows its next date, soonest first, and one with nothing left drops out", () => {
    const rent = schedule({ _tag: "Months", every: Every.make(1) }, "2026-03-01")

    const gym = {
      ...schedule({ _tag: "Weeks", every: Every.make(2) }, "2026-02-20"),
      id: ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000002")
    }

    const done = {
      ...schedule({ _tag: "Once" }, "2026-01-05"),
      id: ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000003")
    }

    const coming = upcomingOf([
      { schedule: rent, lastEntered: day("2026-03-01"), payee: Payee.make("Landlord") },
      { schedule: gym, lastEntered: null, payee: Payee.make("") },
      { schedule: done, lastEntered: day("2026-01-05"), payee: Payee.make("") }
    ])

    assert.deepStrictEqual(
      coming.map((entry) => [entry.payee, entry.next, entry.assignment._tag]),
      [
        ["", "2026-02-20", "None"],
        ["Landlord", "2026-04-01", "None"]
      ]
    )
  })

  it("a schedule that is gone or finished says so", () => {
    assert.strictEqual(
      new ScheduleNotFound({ scheduleId: schedule({ _tag: "Once" }, "2026-01-01").id }).message,
      "That schedule doesn't exist or has nothing left to enter"
    )
  })

  it("entering early is dated today; entering late keeps the date it was due", () => {
    assert.deepStrictEqual(
      [enteredOn(day("2026-03-01"), day("2026-02-15")), enteredOn(day("2026-02-01"), day("2026-02-15"))],
      days("2026-02-15", "2026-02-01")
    )
  })
})
