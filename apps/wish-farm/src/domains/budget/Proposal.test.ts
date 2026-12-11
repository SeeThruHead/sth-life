import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { farmCategoryOf, keyOf, proposalsFor, savedIn } from "./Proposal.ts"
import type { WishCategory } from "./Snapshot.ts"

const day = Day.make
const nov13 = day("2026-11-13")

const category = (name: string, target: WishCategory["target"] = null, group: WishCategory["group"] = "farm") => ({
  categoryId: `c-${name}`,
  name,
  group,
  target,
  balance: dollars(0),
  months: []
})

describe("what's saved toward a wish", () => {
  const oct = day("2026-10-01")

  const savings = {
    ...category("Savings 2026"),
    balance: dollars(0),
    months: [
      { month: oct, assigned: dollars(5000), heldBefore: dollars(0) },
      { month: day("2026-11-01"), assigned: dollars(1000), heldBefore: dollars(0) }
    ]
  }

  it("is everything assigned to the Wish Farm category with its name since the wish started, on top of what it held then", () => {
    const saved = savedIn([savings, { ...category("Kayak - 1200", null, "list"), balance: dollars(300) }])

    expect(saved("savings 2026", oct)).toBe(dollars(6000))
    expect(saved("Savings 2026", day("2026-11-01"))).toBe(dollars(1000))
    expect(saved("Kayak", oct)).toBeUndefined()
    expect(saved("Electric board", oct)).toBeUndefined()
  })

  it("counts money moved out of the category for something else as no longer saved, and never goes below nothing", () => {
    const vet = { ...savings, months: [{ month: oct, assigned: -300000, heldBefore: dollars(2000) }] }

    expect(savedIn([vet])("Savings 2026", oct)).toBe(dollars(0))
    expect(
      savedIn([{ ...vet, months: [{ month: oct, assigned: -50000, heldBefore: dollars(2000) }] }])("Savings 2026", oct)
    ).toBe(dollars(1500))
  })

  it("without a month to count from, is what the category holds now", () => {
    expect(savedIn([{ ...savings, balance: dollars(250) }])("Savings 2026", undefined)).toBe(dollars(250))
    expect(savedIn([{ ...savings, balance: dollars(250) }])("Savings 2026", day("2027-01-01"))).toBe(dollars(250))
  })
})

describe("Wish Farm targets proposed from the plan", () => {
  it("names match without case, spaces or a trailing price", () => {
    expect(keyOf(" kayak - 1,200 ")).toBe(keyOf("Kayak"))
    expect(keyOf("5090 - 3500")).toBe("5090")
    expect(keyOf("Mic arm")).toBe("mic arm")
    expect(keyOf('Tablet"')).toBe(keyOf("Tablet"))
    expect(keyOf("Tablet\u201D")).toBe("tablet")
  })

  it("the wishes funded next get a target for their cost by that day; a target anywhere else is cleared; matching targets are left alone", () => {
    const wishes = [
      { name: "Tablet", cost: dollars(2203.1), fundedOn: nov13 },
      { name: "Sample Wish", cost: dollars(450), fundedOn: nov13 },
      { name: "Savings 2026", cost: dollars(11000), fundedOn: day("2026-12-14") },
      { name: "Pay off the loan", cost: null, fundedOn: day("2027-03-14") },
      { name: "Electric board", cost: dollars(5800), fundedOn: null }
    ]

    const proposals = proposalsFor(wishes, [
      category("Tablet", { amount: dollars(2203.1), by: nov13 }),
      category("Sample Wish"),
      category("Savings 2026", { amount: dollars(500), by: null }),
      category("Pay off the loan"),
      category("kayak - 1200"),
      category("Hobby gear - 4000", null, "list"),
      category("Network Upgrade", null, "complete")
    ])

    expect(proposals.changes).toEqual([
      {
        categoryId: "c-Sample Wish",
        name: "Sample Wish",
        now: null,
        want: { amount: dollars(622.56), by: nov13 }
      },
      { categoryId: "c-Savings 2026", name: "Savings 2026", now: { amount: dollars(500), by: null }, want: null }
    ])
    expect(proposals.missing).toEqual(["Electric board"])
    expect(proposals.extra).toEqual(["kayak - 1200"])
  })

  it("a different amount or day is a change; with nothing funded nothing is targeted", () => {
    const wish = { name: "Tablet", cost: dollars(10), fundedOn: nov13 }

    expect(proposalsFor([wish], [category("Tablet", { amount: dollars(9), by: nov13 })]).changes).toHaveLength(1)
    expect(
      proposalsFor([wish], [category("Tablet", { amount: dollars(10), by: day("2026-11-14") })]).changes
    ).toHaveLength(1)
    expect(
      proposalsFor([{ ...wish, fundedOn: null }], [category("Tablet", { amount: dollars(10), by: null })]).changes
    ).toEqual([{ categoryId: "c-Tablet", name: "Tablet", now: { amount: dollars(10), by: null }, want: null }])
  })

  it("a wish with no known cost doesn't decide which wish is next", () => {
    const proposals = proposalsFor(
      [
        { name: "Pay off the gym", cost: null, fundedOn: day("2026-10-24") },
        { name: "Kayak", cost: dollars(1200), fundedOn: day("2026-10-30") }
      ],
      [category("Kayak")]
    )

    expect(proposals.changes).toEqual([
      { categoryId: "c-Kayak", name: "Kayak", now: null, want: { amount: dollars(1200), by: day("2026-10-30") } }
    ])
  })

  it("a wish's own category is the Wish Farm category with its name", () => {
    const own = farmCategoryOf([category("Tablet - 1200"), category("Kayak", null, "list")])

    expect(own("Tablet")).toBe("c-Tablet - 1200")
    expect(own("Kayak")).toBeUndefined()
  })
})
