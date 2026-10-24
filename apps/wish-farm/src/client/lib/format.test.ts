import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { money, shortDay } from "./format.ts"

describe("format", () => {
  it("money shows dollars with separators, and cents only when there are some", () => {
    expect(money(114000)).toBe("$1,140")
    expect(money(731273)).toBe("$7,312.73")
    expect(money(5)).toBe("$0.05")
    expect(money(-22900)).toBe("-$229")
  })

  it("a day reads as weekday, day and month, with the year only when it isn't this year's", () => {
    expect(shortDay(Day.make("2026-10-30"), Day.make("2026-10-23"))).toBe("Fri 30 Oct")
    expect(shortDay(Day.make("2027-03-15"), Day.make("2026-10-23"))).toBe("Mon 15 Mar 2027")
  })
})
