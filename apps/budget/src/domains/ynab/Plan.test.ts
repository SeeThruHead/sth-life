import { describe, expect, it } from "@effect/vitest"
import { Month } from "../../kernel/Month.ts"
import { CopyStarted, NoCopy, auditedMonth, monthOfYnab } from "./Plan.ts"

describe("the YNAB copy's plan", () => {
  it("audits the later of this month and the month the copy started", () => {
    expect(auditedMonth(Month.make("2026-10"), Month.make("2026-11"))).toBe("2026-11")
    expect(auditedMonth(Month.make("2026-12"), Month.make("2026-11"))).toBe("2026-12")
  })

  it("reads YNAB's first-of-the-month dates as months", () => {
    expect(monthOfYnab("2026-11-01")).toBe("2026-11")
  })

  it("says why a copy can't start or sync", () => {
    expect([new CopyStarted().message, new NoCopy().message]).toEqual([
      "The YNAB copy has already started",
      "The YNAB copy hasn't started"
    ])
  })
})
