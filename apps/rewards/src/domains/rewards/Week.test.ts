import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { weekViewOf } from "./Week.ts"

const week = Day.make("2026-10-25")

describe("a reward week as the slice shows it", () => {
  it("a run that gave up or is retrying is stuck, with the first line of why", () => {
    assert.deepStrictEqual(
      [
        weekViewOf({ week, status: "failed", lastError: "Unreachable: YNAB\n  at stack", held: null, paid: null }),
        weekViewOf({ week, status: "retrying", lastError: null, held: { held: true, categoryId: "c" }, paid: null })
      ],
      [
        { week, state: "stuck", wishName: null, note: "Unreachable: YNAB" },
        { week, state: "stuck", wishName: null, note: null }
      ]
    )
  })
})
