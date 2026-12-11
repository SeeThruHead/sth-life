import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { AccountId, CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { assignedLater, carriedTo, monthAt, rollForward, rollup } from "./Rollup.ts"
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

const spent = (
  categoryId: CategoryId,
  assigned: number,
  cash: number,
  onCards: ReadonlyArray<readonly [AccountId, number]>
) => ({
  categoryId,
  assigned: dollars(assigned),
  activity: dollars(cash + onCards.reduce((sum, [, paid]) => sum + paid, 0)),
  onCards: onCards.map(([card, paid]) => ({ card, amount: dollars(paid) }))
})

const of = (rolled: MonthRollup | undefined, categoryId: CategoryId) =>
  rolled?.categories.find((category) => category.categoryId === categoryId)

const ahead = (rolled: ReadonlyArray<MonthRollup>, offset: number) => assignedLater(rolled, addMonths(january, offset))

const shown = (rolled: ReadonlyArray<MonthRollup>, offset: number) =>
  milliunits((rolled[offset]?.readyToAssign ?? 0) - ahead(rolled, offset))

describe("credit cards in the month", () => {
  const visa = AccountId.make("01900000-0000-7000-8000-0000000000a1")
  const amex = AccountId.make("01900000-0000-7000-8000-0000000000a2")
  const visaPayment = CategoryId.make("01900000-0000-7000-8000-0000000000b1")
  const amexPayment = CategoryId.make("01900000-0000-7000-8000-0000000000b2")

  const cards = [
    { card: visa, payment: visaPayment },
    { card: amex, payment: amexPayment }
  ]

  const withCards = (offset: number, inflows: number, categories: MonthEntry["categories"]): MonthEntry => ({
    ...month(offset, inflows, categories),
    cards
  })

  it("spending on a card moves what the category covers into the card's payment category", () => {
    const [first] = rollup([withCards(0, 1000, [spent(groceries, 500, 0, [[visa, -120]])])])

    assert.deepStrictEqual(
      [of(first, groceries)?.available, of(first, visaPayment)?.activity, of(first, visaPayment)?.available],
      [dollars(380), dollars(120), dollars(120)]
    )
    assert.deepStrictEqual([first?.readyToAssign, first?.overspent], [dollars(500), dollars(0)])
  })

  it("what the category can't cover is credit overspending: it resets next month and leaves Ready to Assign alone", () => {
    const [first, second] = rollup([
      withCards(0, 1000, [spent(groceries, 100, 0, [[visa, -150]])]),
      withCards(1, 0, [])
    ])

    assert.deepStrictEqual(
      [of(first, groceries)?.available, of(first, groceries)?.creditOverspent, of(first, visaPayment)?.available],
      [dollars(-50), dollars(50), dollars(100)]
    )
    assert.deepStrictEqual(
      [first?.overspent, second?.readyCarried, of(second, groceries)?.available, of(second, visaPayment)?.available],
      [dollars(0), dollars(900), dollars(0), dollars(100)]
    )
  })

  it("cash spending is overspent first, because that money has left the bank; the rest is card debt", () => {
    const [cashFirst] = rollup([withCards(0, 1000, [spent(groceries, 60, -30, [[visa, -50]])])])
    const [both] = rollup([withCards(0, 1000, [spent(groceries, 10, -30, [[visa, -50]])])])

    assert.deepStrictEqual(
      [
        of(cashFirst, groceries)?.cashOverspent,
        of(cashFirst, groceries)?.creditOverspent,
        of(cashFirst, visaPayment)?.available,
        cashFirst?.overspent
      ],
      [dollars(20), dollars(0), dollars(50), dollars(20)]
    )
    assert.deepStrictEqual(
      [
        of(both, groceries)?.cashOverspent,
        of(both, groceries)?.creditOverspent,
        of(both, visaPayment)?.available,
        both?.overspent
      ],
      [dollars(30), dollars(40), dollars(10), dollars(30)]
    )
  })

  it("a refund on a card goes back to its category and out of the payment category", () => {
    const [first] = rollup([withCards(0, 0, [spent(groceries, 0, 0, [[visa, 40]])])])

    assert.deepStrictEqual(
      [of(first, groceries)?.available, of(first, visaPayment)?.activity],
      [dollars(40), dollars(-40)]
    )
  })

  it("interest in the payment category needs covering but isn't taken from Ready to Assign; paying more than it holds is", () => {
    const [interest, next] = rollup([withCards(0, 500, [spent(visaPayment, 0, 0, [[visa, -12]])]), withCards(1, 0, [])])
    const [overpaid] = rollup([withCards(0, 500, [spent(visaPayment, 100, -150, [])])])

    assert.deepStrictEqual(
      [of(interest, visaPayment)?.available, interest?.overspent, next?.readyCarried],
      [dollars(-12), dollars(0), dollars(500)]
    )
    assert.deepStrictEqual([of(overpaid, visaPayment)?.cashOverspent, overpaid?.overspent], [dollars(50), dollars(50)])
  })

  it("several cards in one category are covered in account order", () => {
    const [first] = rollup([
      withCards(0, 1000, [
        spent(groceries, 100, 0, [
          [visa, -80],
          [amex, -60]
        ])
      ])
    ])

    assert.deepStrictEqual(
      [of(first, visaPayment)?.available, of(first, amexPayment)?.available, of(first, groceries)?.creditOverspent],
      [dollars(80), dollars(20), dollars(40)]
    )
  })
})

describe("budgeting ahead", () => {
  const november = 10
  const december = 11
  it("today a month's Ready to Assign ignores later months: 5,000 assigned in December still shows as ready in November", () => {
    const rolled = rollup([
      ...Array.from({ length: 10 }, (_, offset) => month(offset, 0, [])),
      month(november, 5000, [line(groceries, 0, 0)]),
      month(december, 0, [line(rent, 5000, 0)])
    ])

    assert.deepStrictEqual(
      [rolled[november]?.readyToAssign, rolled[december]?.readyToAssign],
      [dollars(5000), dollars(0)]
    )
    assert.deepStrictEqual([ahead(rolled, november), ahead(rolled, december)], [dollars(5000), dollars(0)])
  })

  it("overspending November after budgeting December leaves every month 300 short, and covering it from December's money evens it out", () => {
    const overspent = rollup([
      ...Array.from({ length: 10 }, (_, offset) => month(offset, 0, [])),
      month(november, 5000, [line(groceries, 0, -300)]),
      month(december, 0, [line(rent, 5000, 0)])
    ])

    const covered = rollup([
      ...Array.from({ length: 10 }, (_, offset) => month(offset, 0, [])),
      month(november, 5000, [line(groceries, 300, -300)]),
      month(december, 0, [line(rent, 4700, 0)])
    ])

    assert.deepStrictEqual(
      [overspent[november]?.readyToAssign, overspent[december]?.readyToAssign],
      [dollars(5000), dollars(-300)]
    )
    assert.deepStrictEqual([shown(overspent, november), shown(overspent, december)], [dollars(-300), dollars(-300)])
    assert.deepStrictEqual([shown(covered, november), shown(covered, december)], [dollars(0), dollars(0)])
  })

  it("money coming in a later month isn't ready to assign before it arrives", () => {
    const rolled = rollup([month(0, 1000, [line(groceries, 1000, 0)]), month(1, 2000, [])])

    assert.deepStrictEqual([ahead(rolled, 0), rolled[1]?.readyToAssign], [dollars(0), dollars(2000)])
    assert.strictEqual(assignedLater(rolled, Month.make("2030-01")), dollars(0))
  })
})
