import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { momentText, money, monthTitle, shortDate, slashDate, statusText, unsignedMoney } from "./format.ts"

describe("format", () => {
  it("money is dollars and cents, with the minus sign before the dollar sign", () => {
    expect(money(dollars(1823))).toBe("$1,823.00")
    expect(money(dollars(-15))).toBe("-$15.00")
    expect(money(0)).toBe("$0.00")
    expect(unsignedMoney(dollars(-127.43))).toBe("$127.43")
  })

  it("months and days read the way the budget shows them", () => {
    expect(monthTitle(Month.make("2026-02"))).toBe("February 2026")
    expect(shortDate(Day.make("2026-12-01"))).toBe("Dec 1")
    expect(slashDate(Day.make("2026-02-15"))).toBe("02/15/2026")
  })

  it("each status reads as a short line under the category", () => {
    expect(statusText({ _tag: "Overspent", spent: dollars(95), assigned: dollars(80) })).toBe(
      "Overspent $95.00 of $80.00"
    )
    expect(statusText({ _tag: "MoreNeeded", needed: dollars(100), by: Day.make("2026-12-01") })).toBe(
      "$100.00 more needed by Dec 1"
    )
    expect(statusText({ _tag: "MoreNeeded", needed: dollars(100), by: null })).toBe("$100.00 more needed")
    expect(statusText({ _tag: "FullySpent" })).toBe("Fully Spent")
    expect(statusText({ _tag: "Spent", spent: dollars(320), target: dollars(500) })).toBe("Spent $320.00 of $500.00")
    expect(statusText({ _tag: "Funded" })).toBe("Funded")
    expect(statusText({ _tag: "Quiet" })).toBe("")
  })
})

describe("a moment in the person's time zone", () => {
  it("reads as a short date and time where they are", () => {
    expect(momentText("2026-11-02T14:15:00.000Z", "America/Toronto")).toBe("Nov 2, 9:15 AM")
  })
})
