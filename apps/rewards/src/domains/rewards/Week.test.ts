import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { heldNote, weekViewOf } from "./Week.ts"

const week = Day.make("2026-10-25")

describe("a reward week as an app shows it", () => {
  it("a run that gave up or is retrying is stuck, with the first line of why", () => {
    assert.deepStrictEqual(
      [
        weekViewOf({
          week,
          status: "failed",
          lastError: "Unreachable: Wish Farm\n  at stack",
          held: null,
          settled: null
        }),
        weekViewOf({
          week,
          status: "retrying",
          lastError: null,
          held: { amount: 100, wishName: "Tablet", note: null },
          settled: { amount: 100, to: null, wishName: null }
        })
      ],
      [
        { week, state: "stuck", amount: 0, wishName: null, note: "Unreachable: Wish Farm" },
        { week, state: "stuck", amount: 100, wishName: null, note: null }
      ]
    )
  })

  it("says why nothing was held", () => {
    assert.deepStrictEqual(
      [
        heldNote({ held: 100, wishName: "Tablet" }),
        heldNote({ held: 0, wishName: "Tablet" }),
        heldNote({ held: 0, wishName: null })
      ],
      [null, "Tablet had nothing to hold", "no treat was being funded"]
    )
  })
})
