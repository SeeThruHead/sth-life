import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { BudgetApi, BudgetRefused } from "./Budget.ts"

const fieldsOf = (schema: Schema.Top): ReadonlyArray<string> =>
  "fields" in schema && typeof schema.fields === "object" && schema.fields !== null ? Object.keys(schema.fields) : []

const writes = new Set(["SetTarget", "MoveCategory", "Unschedule", "EnsureCategory", "Assign"])

describe("the Budget contract", () => {
  it("every call says whose budget it's for, and every write carries a command id so a retry is recognised", () => {
    const calls = [...BudgetApi.requests.values()].map((rpc) => ({
      tag: rpc._tag,
      fields: fieldsOf(rpc.payloadSchema)
    }))

    assert.isAbove(calls.length, 10)
    assert.deepStrictEqual(
      calls.filter((call) => !call.fields.includes("person")).map((call) => call.tag),
      []
    )
    assert.deepStrictEqual(
      calls.filter((call) => writes.has(call.tag) && !call.fields.includes("commandId")).map((call) => call.tag),
      []
    )
    assert.deepStrictEqual(
      calls.filter((call) => !writes.has(call.tag) && call.fields.includes("commandId")).map((call) => call.tag),
      []
    )
  })

  it("a refusal reads as its reason", () => {
    assert.strictEqual(new BudgetRefused({ reason: "YNAB refused the token" }).message, "YNAB refused the token")
  })
})
