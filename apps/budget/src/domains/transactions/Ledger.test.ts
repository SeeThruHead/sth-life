import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { linesOf, monthEntries, negated } from "./Ledger.ts"
import type { Line } from "./Ledger.ts"
import { Memo } from "./Transaction.ts"

const groceries = CategoryId.make("01900000-0000-7000-8000-000000000001")
const rent = CategoryId.make("01900000-0000-7000-8000-000000000002")
const day = Day.make("2026-02-14")
const february = Month.make("2026-02")

describe("Ledger", () => {
  it("a transaction puts its amount into a category, into Ready to Assign, nowhere, or into each split line", () => {
    assert.deepStrictEqual(linesOf(day, dollars(-40), { _tag: "Category", categoryId: groceries }), [
      { month: february, categoryId: groceries, amount: dollars(-40) }
    ])
    assert.deepStrictEqual(linesOf(day, dollars(3500), { _tag: "ReadyToAssign" }), [
      { month: february, categoryId: null, amount: dollars(3500) }
    ])
    assert.deepStrictEqual(linesOf(day, dollars(-500), { _tag: "None" }), [])
    assert.deepStrictEqual(
      linesOf(day, dollars(-60), {
        _tag: "Split",
        lines: [
          { to: { _tag: "Category", categoryId: groceries }, amount: dollars(-45), memo: Memo.make("food") },
          { to: { _tag: "ReadyToAssign" }, amount: dollars(-15), memo: Memo.make("") }
        ]
      }),
      [
        { month: february, categoryId: groceries, amount: dollars(-45) },
        { month: february, categoryId: null, amount: dollars(-15) }
      ]
    )
  })

  it("months between two ends come out in order, empty ones included, with inflows and each category's sums", () => {
    const lines: ReadonlyArray<Line> = [
      { month: february, categoryId: null, amount: dollars(3500) },
      { month: february, categoryId: groceries, amount: dollars(-40) },
      { month: february, categoryId: groceries, amount: dollars(-10) },
      { month: Month.make("2026-04"), categoryId: rent, amount: dollars(-1800) }
    ]
    const assigned = [
      { month: february, categoryId: rent, amount: dollars(1800) },
      { month: february, categoryId: groceries, amount: dollars(400) }
    ]

    assert.deepStrictEqual(monthEntries(lines, assigned, february, Month.make("2026-04")), [
      {
        month: february,
        inflows: dollars(3500),
        categories: [
          { categoryId: rent, assigned: dollars(1800), activity: dollars(0) },
          { categoryId: groceries, assigned: dollars(400), activity: dollars(-50) }
        ]
      },
      { month: Month.make("2026-03"), inflows: dollars(0), categories: [] },
      {
        month: Month.make("2026-04"),
        inflows: dollars(0),
        categories: [{ categoryId: rent, assigned: dollars(0), activity: dollars(-1800) }]
      }
    ])
  })

  it("taking a transaction's lines back out leaves nothing behind in any month", () => {
    const line = fc.record({
      month: fc.integer({ min: 0, max: 5 }).map((offset) => addMonths(february, offset)),
      categoryId: fc.constantFrom(groceries, rent, null),
      amount: fc.integer({ min: -1_000_000, max: 1_000_000 }).map(milliunits)
    })
    fc.assert(
      fc.property(fc.array(line), fc.array(line), (kept, removed) => {
        const before = monthEntries(kept, [], february, addMonths(february, 5))
        const after = monthEntries([...kept, ...removed, ...negated(removed)], [], february, addMonths(february, 5))
        const totals = (entries: typeof before) =>
          entries.map((entry) => [
            entry.inflows,
            ...entry.categories.map((category) => [category.categoryId, category.activity])
          ])
        const nonzero = (entries: typeof before) =>
          totals(entries).map((month) => month.filter((item) => !Array.isArray(item) || item[1] !== 0))

        assert.deepStrictEqual(nonzero(after), nonzero(before))
      })
    )
  })
})
