import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { Connection } from "./Connection.ts"

describe("a budget connection", () => {
  it("names its source, its plan, when it was connected, and how it keeps YNAB in step", () => {
    const sync = { keepInStep: true, lastSync: "YNAB matched the plan on 2026-10-24." }

    expect(
      Schema.is(Connection)({ source: "ynab", planName: "PAYEE", connectedAt: "2026-10-24T05:10:00.000Z", ...sync })
    ).toBe(true)
    expect(Schema.is(Connection)({ source: "mint", planName: "PAYEE", connectedAt: "2026-10-24", ...sync })).toBe(false)
  })
})
