import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { addMonths, businessDayBefore, dayOfMonth, daysInMonth, inMonthOn, isWeekend, monthsFrom } from "./Calendar.ts"

const day = Day.make

describe("calendar", () => {
  it("reads the day of the month and the length of a month, leap years included", () => {
    expect(dayOfMonth(day("2026-10-23"))).toBe(23)
    expect(daysInMonth(day("2026-10-23"))).toBe(31)
    expect(daysInMonth(day("2026-11-01"))).toBe(30)
    expect(daysInMonth(day("2027-02-10"))).toBe(28)
    expect(daysInMonth(day("2028-02-10"))).toBe(29)
  })

  it("puts a day of the month into a month, falling back to its last day", () => {
    expect(inMonthOn(day("2026-10-02"), 15)).toBe("2026-10-15")
    expect(inMonthOn(day("2027-02-02"), 31)).toBe("2027-02-28")
    expect(inMonthOn(day("2026-11-30"), 31)).toBe("2026-11-30")
  })

  it("knows weekends", () => {
    expect(isWeekend(day("2026-10-24"))).toBe(true)
    expect(isWeekend(day("2026-10-25"))).toBe(true)
    expect(isWeekend(day("2026-10-26"))).toBe(false)
    expect(isWeekend(day("2026-10-23"))).toBe(false)
  })

  it("the business day before a date skips back over a weekend", () => {
    expect(businessDayBefore(day("2026-10-28"))).toBe("2026-10-27")
    expect(businessDayBefore(day("2026-10-26"))).toBe("2026-10-23")
    expect(businessDayBefore(day("2026-10-25"))).toBe("2026-10-23")
  })

  it("lists the first of each month from a day's month on", () => {
    expect(monthsFrom(day("2026-10-23"), 3)).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"])
    expect(monthsFrom(day("2026-12-31"), 2)).toEqual(["2026-12-01", "2027-01-01"])
  })
})

describe("adding months", () => {
  it("keeps the day of the month, or the month's last day when it is shorter", () => {
    expect(addMonths(day("2026-10-23"), 6)).toBe("2027-04-23")
    expect(addMonths(day("2026-10-23"), 36)).toBe("2029-10-23")
    expect(addMonths(day("2027-01-31"), 1)).toBe("2027-02-28")
  })
})
