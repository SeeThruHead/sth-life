import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { DayOfMonth, IncomeName, IncomeNotFound, LumpSumNotFound, incomeDays, landsOn, paydays } from "./Income.ts"
import { IncomeId, LumpSumId } from "../../kernel/Ids.ts"
import type { Income, PaySchedule } from "./Income.ts"

const day = Day.make

const semiMonthly: PaySchedule = {
  cadence: { _tag: "SemiMonthly" },
  landing: "dayBefore",
  amounts: [
    { from: day("2026-01-01"), net: dollars(6800) },
    { from: day("2026-10-16"), net: dollars(7312.73) }
  ]
}

describe("paydays", () => {
  it("a cheque lands the day before its date, or on the business day before a weekend date", () => {
    expect(landsOn("dayBefore", day("2026-10-15"))).toBe("2026-10-14")
    expect(landsOn("dayBefore", day("2026-11-15"))).toBe("2026-11-13")
    expect(landsOn("dayBefore", day("2026-10-31"))).toBe("2026-10-30")
    expect(landsOn("onTheDay", day("2026-10-15"))).toBe("2026-10-15")
    expect(landsOn("onTheDay", day("2026-11-15"))).toBe("2026-11-13")
  })

  it("semi-monthly pay comes on the 15th and the last day, at the amount in force on that date", () => {
    expect(paydays(semiMonthly, day("2026-10-01"), day("2026-11-30"))).toEqual([
      { day: day("2026-10-14"), amount: dollars(6800) },
      { day: day("2026-10-30"), amount: dollars(7312.73) },
      { day: day("2026-11-13"), amount: dollars(7312.73) },
      { day: day("2026-11-29"), amount: dollars(7312.73) }
    ])
  })

  it("a cheque whose date is just past the window but lands inside it is counted", () => {
    expect(paydays(semiMonthly, day("2026-11-01"), day("2026-11-14"))).toEqual([
      { day: day("2026-11-13"), amount: dollars(7312.73) }
    ])
  })

  it("biweekly pay counts every fourteen days from its first date, and monthly pay comes on its day", () => {
    const biweekly: PaySchedule = {
      cadence: { _tag: "Biweekly", from: day("2026-10-09") },
      landing: "onTheDay",
      amounts: [{ from: day("2026-01-01"), net: dollars(3000) }]
    }

    const monthly: PaySchedule = {
      cadence: { _tag: "Monthly", day: DayOfMonth.make(31) },
      landing: "onTheDay",
      amounts: [{ from: day("2026-01-01"), net: dollars(9000) }]
    }

    expect(paydays(biweekly, day("2026-10-01"), day("2026-11-10")).map((payday) => payday.day)).toEqual([
      "2026-10-09",
      "2026-10-23",
      "2026-11-06"
    ])
    expect(paydays(monthly, day("2027-01-15"), day("2027-03-15")).map((payday) => payday.day)).toEqual([
      "2027-01-29",
      "2027-02-26"
    ])
  })

  it("no pay is counted before the first amount starts", () => {
    const starting: PaySchedule = { ...semiMonthly, amounts: [{ from: day("2026-11-01"), net: dollars(100) }] }

    expect(paydays(starting, day("2026-10-01"), day("2026-11-20")).map((payday) => payday.day)).toEqual(["2026-11-13"])
  })
})

describe("lump sum errors", () => {
  it("an unknown lump sum says so in plain words", () => {
    expect(new LumpSumNotFound({ lumpSumId: LumpSumId.make("01900000-0000-7000-8000-000000000009") }).message).toBe(
      "That lump sum isn't in the plan"
    )
  })
})

const income = (cadence: Income["cadence"], extra: Partial<Income> = {}): Income => ({
  id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
  name: IncomeName.make("Employer"),
  cadence,
  landing: "dayBefore",
  amounts: [
    { from: day("2026-01-01"), amount: dollars(6700.36) },
    { from: day("2026-10-16"), amount: dollars(7312.73) }
  ],
  startsOn: day("2026-01-01"),
  ...extra
})

describe("income on its days", () => {
  it("pay twice a month lands like a pay schedule, at the amount in force", () => {
    expect(incomeDays(income({ _tag: "SemiMonthly" }), day("2026-10-01"), day("2026-11-30"))).toEqual([
      { day: day("2026-10-14"), amount: dollars(6700.36) },
      { day: day("2026-10-30"), amount: dollars(7312.73) },
      { day: day("2026-11-13"), amount: dollars(7312.73) },
      { day: day("2026-11-29"), amount: dollars(7312.73) }
    ])
  })

  it("a linked income counts no payday before the budget's next scheduled one, because that pay is already in cash", () => {
    const enteredEarly = income({ _tag: "SemiMonthly" }, { nextPay: day("2026-11-15") })

    expect(incomeDays(enteredEarly, day("2026-10-29"), day("2026-11-30")).map((each) => each.day)).toEqual([
      "2026-11-13",
      "2026-11-29"
    ])
    expect(
      incomeDays(income({ _tag: "SemiMonthly" }), day("2026-10-29"), day("2026-11-30")).map((each) => each.day)
    ).toEqual(["2026-10-30", "2026-11-13", "2026-11-29"])
  })

  it("monthly, every two weeks, yearly and once each come on their own days, shifted off weekends", () => {
    const gig = income({ _tag: "Monthly", day: DayOfMonth.make(9) }, { landing: "onTheDay" })
    const biweekly = income({ _tag: "Biweekly", from: day("2026-10-30") }, { landing: "onTheDay" })
    const weekly = income({ _tag: "Weekly", from: day("2026-10-30") }, { landing: "onTheDay" })
    const refund = income({ _tag: "Once", day: day("2027-03-15") }, { landing: "onTheDay" })
    const bonus = income({ _tag: "Yearly", month: 4, day: DayOfMonth.make(15) }, { landing: "onTheDay" })

    expect(incomeDays(gig, day("2026-11-01"), day("2027-01-31")).map((each) => each.day)).toEqual([
      "2026-11-09",
      "2026-12-09",
      "2027-01-08"
    ])
    expect(incomeDays(biweekly, day("2026-10-24"), day("2026-11-30")).map((each) => each.day)).toEqual([
      "2026-10-30",
      "2026-11-13",
      "2026-11-27"
    ])
    expect(incomeDays(weekly, day("2026-10-24"), day("2026-11-16")).map((each) => each.day)).toEqual([
      "2026-10-30",
      "2026-11-06",
      "2026-11-13"
    ])
    expect(incomeDays(refund, day("2026-10-24"), day("2027-12-31")).map((each) => each.day)).toEqual(["2027-03-15"])
    expect(incomeDays(bonus, day("2026-10-24"), day("2028-12-31")).map((each) => each.day)).toEqual([
      "2027-04-15",
      "2028-04-14"
    ])
  })

  it("nothing comes before an income starts or after it ends", () => {
    const ended = income(
      { _tag: "Monthly", day: DayOfMonth.make(9) },
      { landing: "onTheDay", endsOn: day("2026-12-31") }
    )

    const later = income(
      { _tag: "Monthly", day: DayOfMonth.make(9) },
      { landing: "onTheDay", startsOn: day("2027-01-01") }
    )

    expect(incomeDays(ended, day("2026-11-01"), day("2027-02-28")).map((each) => each.day)).toEqual([
      "2026-11-09",
      "2026-12-09"
    ])
    expect(incomeDays(later, day("2026-11-01"), day("2027-02-28")).map((each) => each.day)).toEqual([
      "2027-01-08",
      "2027-02-09"
    ])
    expect(new IncomeNotFound({ incomeId: income({ _tag: "SemiMonthly" }).id }).message).toBe(
      "That income isn't in the plan"
    )
  })
})
