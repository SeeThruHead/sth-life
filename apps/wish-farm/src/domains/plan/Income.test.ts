import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { DayOfMonth, LumpSumNotFound, landsOn, paydays } from "./Income.ts"
import { LumpSumId } from "../../kernel/Ids.ts"
import type { PaySchedule } from "./Income.ts"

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
