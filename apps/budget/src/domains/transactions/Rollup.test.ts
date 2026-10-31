import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { carriedTo, monthAt, rollForward, rollup } from "./Rollup.ts"
import type { MonthEntry, MonthRollup } from "./Rollup.ts"

const groceries = CategoryId.make("01900000-0000-7000-8000-000000000001")
const rent = CategoryId.make("01900000-0000-7000-8000-000000000002")
const gifts = CategoryId.make("01900000-0000-7000-8000-000000000003")
const ids = [groceries, rent, gifts]
const january = Month.make("2026-01")

const month = (offset: number, inflows: number, categories: MonthEntry["categories"]): MonthEntry => ({
  month: addMonths(january, offset),
  inflows: dollars(inflows),
  categories
})

const line = (categoryId: CategoryId, assigned: number, activity: number) => ({
  categoryId,
  assigned: dollars(assigned),
  activity: dollars(activity)
})

const amount = fc.integer({ min: -2_000_000, max: 2_000_000 }).map(milliunits)

const entries = fc.integer({ min: 1, max: 14 }).chain((count) =>
  fc.tuple(
    ...Array.from({ length: count }, (_, offset) =>
      fc
        .record({
          inflows: fc.integer({ min: 0, max: 5_000_000 }).map(milliunits),
          categories: fc
            .subarray(ids)
            .chain((chosen) =>
              fc.tuple(
                ...chosen.map((categoryId) =>
                  fc.record({ categoryId: fc.constant(categoryId), assigned: amount, activity: amount })
                )
              )
            )
        })
        .map((entry) => ({ ...entry, month: addMonths(january, offset) }))
    )
  )
)

describe("Rollup", () => {
  it("overspending a category resets it to zero next month and comes out of that month's Ready to Assign", () => {
    const [first, second] = rollup([month(0, 1000, [line(groceries, 400, -450)]), month(1, 0, [])])
    assert.deepStrictEqual(
      { available: first?.categories[0]?.available, overspent: first?.overspent, ready: first?.readyToAssign },
      { available: dollars(-50), overspent: dollars(50), ready: dollars(600) }
    )
    assert.deepStrictEqual(
      {
        carried: second?.categories[0]?.carried,
        available: second?.categories[0]?.available,
        ready: second?.readyToAssign
      },
      { carried: dollars(0), available: dollars(0), ready: dollars(550) }
    )
  })

  it("money left in a category carries into the next month, and a category can start later", () => {
    const [, second] = rollup([month(0, 500, [line(rent, 300, -200)]), month(1, 0, [line(gifts, 50, 0)])])
    assert.deepStrictEqual(
      second?.categories.map((category) => [category.categoryId, category.carried, category.available]),
      [
        [rent, dollars(100), dollars(100)],
        [gifts, dollars(0), dollars(50)]
      ]
    )
    assert.strictEqual(second?.readyToAssign, dollars(150))
  })

  it("money is never created or lost: Ready to Assign plus everything available is every inflow plus every activity so far", () => {
    fc.assert(
      fc.property(entries, (months) =>
        rollup(months).every((rolled, index) => {
          const sofar = months.slice(0, index + 1)
          const received = sofar.reduce((sum, entry) => sum + entry.inflows, 0)
          const spent = sofar.flatMap((entry) => entry.categories).reduce((sum, entry) => sum + entry.activity, 0)
          const held = rolled.categories.reduce((sum, category) => sum + category.available, 0)

          return rolled.readyToAssign + held === received + spent
        })
      )
    )
  })

  it("editing a past month and rolling forward from it gives the same months as rolling everything again", () => {
    fc.assert(
      fc.property(entries, entries, fc.nat(), (before, after, pick) => {
        const length = Math.min(before.length, after.length)
        const from = pick % length
        const edited = [...before.slice(0, from), ...after.slice(from, length)]
        const previous = rollup(before.slice(0, length))

        assert.deepStrictEqual(rollForward(previous, edited, addMonths(january, from)), rollup(edited))
      })
    )
  })
})

describe("a month without its own row", () => {
  it("rolls forward from the latest month before it, carrying positive money and last month's overspending", () => {
    const [first] = rollup([month(0, 1000, [line(groceries, 400, -450), line(rent, 300, -100)])])
    const april = monthAt(addMonths(january, 3), first)

    assert.deepStrictEqual(
      april?.categories.map((category) => [category.categoryId, category.carried, category.available]),
      [
        [groceries, dollars(0), dollars(0)],
        [rent, dollars(200), dollars(200)]
      ]
    )
    assert.strictEqual(april?.readyToAssign, dollars(250))
    assert.strictEqual(monthAt(january, first), first)
    assert.strictEqual(monthAt(addMonths(january, -1), first), undefined)
    assert.strictEqual(monthAt(january, undefined), undefined)
  })
})

const held = (entry: MonthRollup) =>
  entry.readyToAssign + entry.categories.reduce((sum, category) => sum + Math.max(category.available, 0), 0)

describe("months with nothing recorded yet", () => {
  it("carry what is available forward, start overspent categories at zero, and take overspending once from Ready to Assign", () => {
    const [first] = rollup([month(0, 1000, [line(groceries, 100, -130), line(rent, 200, 0)])])
    if (first === undefined) return assert.fail("no rollup")
    const march = carriedTo(first, addMonths(first.month, 2))

    assert.deepStrictEqual(
      [march.month, march.readyToAssign, march.categories.map((category) => [category.categoryId, category.available])],
      [
        addMonths(first.month, 2),
        dollars(670),
        [
          [groceries, dollars(0)],
          [rent, dollars(200)]
        ]
      ]
    )
    assert.strictEqual(carriedTo(first, first.month), first)
    assert.strictEqual(carriedTo(first, addMonths(first.month, -1)), first)
  })

  it("carrying forward never makes or loses money once overspending is taken from Ready to Assign", () => {
    fc.assert(
      fc.property(entries, fc.integer({ min: 1, max: 6 }), (months, gap) => {
        const last = rollup(months).at(-1)
        if (last === undefined) return true
        const later = carriedTo(last, addMonths(last.month, gap))
        return held(later) === held(last) - last.overspent
      })
    )
  })
})
