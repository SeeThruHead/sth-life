import { describe, expect, it } from "@effect/vitest"
import { Month } from "../../kernel/Month.ts"
import { Schema } from "effect"
import { CopyStarted, NoCopy, YnabTokenInput, YnabUnavailable, auditedMonth, monthOfYnab } from "./Plan.ts"

describe("the YNAB copy's plan", () => {
  it("audits the later of this month and the month the copy started", () => {
    expect(auditedMonth(Month.make("2026-10"), Month.make("2026-11"))).toBe("2026-11")
    expect(auditedMonth(Month.make("2026-12"), Month.make("2026-11"))).toBe("2026-12")
  })

  it("reads YNAB's first-of-the-month dates as months", () => {
    expect(monthOfYnab("2026-11-01")).toBe("2026-11")
  })

  it("says why a copy can't start or sync", () => {
    expect([new CopyStarted().message, new NoCopy().message, new YnabUnavailable({ reason: "down" }).message]).toEqual([
      "The YNAB copy has already started",
      "The YNAB copy hasn't started",
      "down"
    ])
  })
})

describe("the YNAB token someone pastes", () => {
  it("is trimmed, and can't be empty", () => {
    expect(Schema.decodeSync(YnabTokenInput)(" abc ")).toBe("abc")
    expect(() => Schema.decodeSync(YnabTokenInput)("  ")).toThrow("Paste the token from YNAB")
  })
})
