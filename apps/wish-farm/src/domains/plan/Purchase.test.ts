import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { WishId } from "../../kernel/Ids.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { extraAssigned, matchPurchases, repayments, settle, tagWords } from "./Purchase.ts"
import type { SpentLine } from "./Purchase.ts"
import { Priority, WishName } from "./Wish.ts"
import type { Wish } from "./Wish.ts"
import { ExpenseName } from "./Expense.ts"
import { DayOfMonth } from "./Income.ts"
import { ExpenseId } from "../../kernel/Ids.ts"

const day = Day.make
const ipad = WishId.make("01900000-0000-7000-8000-a00000000001")
const glasses = WishId.make("01900000-0000-7000-8000-a00000000002")
const fundStarter = WishId.make("01900000-0000-7000-8000-a00000000003")
const fundOne = WishId.make("01900000-0000-7000-8000-a00000000004")

const wishes = [
  { id: ipad, name: WishName.make('iPad Air 11"') },
  { id: glasses, name: WishName.make("Ray-Ban Glasses") },
  { id: fundStarter, name: WishName.make("Emergency fund (starter)") },
  { id: fundOne, name: WishName.make("Emergency fund 1") }
]

const line = (lineId: string, memo: string, spent: number, extra: Partial<SpentLine> = {}): SpentLine => ({
  lineId,
  day: day("2026-10-20"),
  spent: signedDollars(spent),
  memo,
  categoryId: "c-fun",
  ...extra
})

const categories = [
  { categoryId: "c-fun", name: "Discretionary" },
  { categoryId: "c-ipad", name: 'iPad Air 11"' }
]

const ownCategory = (name: string) => (name.startsWith("iPad") ? "c-ipad" : undefined)

const match = (lines: ReadonlyArray<SpentLine>, picks: ReadonlyArray<{ lineId: string; wishId: WishId }> = []) =>
  matchPurchases({ lines, wishes, picks, categories, ownCategory })

describe("reading a #wf tag", () => {
  it("takes the words after #wf or #wishfarm, in any case, and ignores memos without the tag", () => {
    expect(tagWords("#wf iPad")).toEqual(["ipad"])
    expect(tagWords("Apple store #WishFarm ray-ban")).toEqual(["ray", "ban"])
    expect(tagWords("#wf")).toEqual([])
    expect(tagWords("bought #wfx thing")).toBeNull()
    expect(tagWords("lunch")).toBeNull()
  })
})

describe("matching tagged purchases to wishes", () => {
  it("a tag matches the one open wish whose name holds every word, by the start of a word", () => {
    const found = match([line("t1", "#wf ipad", 1299.99)])

    expect(found.bought).toEqual([
      {
        wishId: ipad,
        lineIds: ["t1"],
        on: day("2026-10-20"),
        amount: dollars(1299.99),
        categoryId: "c-fun",
        categoryName: "Discretionary",
        own: false
      }
    ])
    expect(found.unmatched).toEqual([])
    expect(match([line("t1", "#wf Ray-Ban", 400)]).bought.map((each) => each.wishId)).toEqual([glasses])
    expect(match([line("t1", "#wf emer fund start", 50)]).bought.map((each) => each.wishId)).toEqual([fundStarter])
  })

  it("no words, no wish, or more than one wish leaves it unmatched; a pick settles it", () => {
    const lines = [
      line("t0", "Lunch", 12),
      line("t1", "#wf", 10),
      line("t2", "#wf boat", 20),
      line("t3", "Gift #wf emergency", 30)
    ]

    const found = match(lines)

    expect(found.bought).toEqual([])
    expect(found.unmatched).toEqual([
      { lineId: "t1", day: day("2026-10-20"), amount: dollars(10), memo: "#wf" },
      { lineId: "t2", day: day("2026-10-20"), amount: dollars(20), memo: "#wf boat" },
      { lineId: "t3", day: day("2026-10-20"), amount: dollars(30), memo: "Gift #wf emergency" }
    ])
    expect(match(lines, [{ lineId: "t3", wishId: fundOne }]).bought.map((each) => [each.wishId, each.amount])).toEqual([
      [fundOne, dollars(30)]
    ])
  })

  it("a pick for a wish that's no longer open falls back to the words", () => {
    const gone = WishId.make("01900000-0000-7000-8000-a00000000099")

    expect(
      match([line("t1", "#wf ipad", 5)], [{ lineId: "t1", wishId: gone }]).bought.map((each) => each.wishId)
    ).toEqual([ipad])
  })

  it("lines for one wish add up, refunds come off, and a wish refunded in full isn't bought", () => {
    const found = match([
      line("t2", "#wf ipad", 299.99, { day: day("2026-10-20"), categoryId: "c-ipad" }),
      line("t1", "#wf ipad", 1000, { day: day("2026-10-22") }),
      line("t3", "#wf ray-ban", 400),
      line("t4", "#wf ray-ban", -400, { categoryId: null })
    ])

    expect(found.unmatched).toEqual([])
    expect(found.bought).toEqual([
      {
        wishId: ipad,
        lineIds: ["t2", "t1"],
        on: day("2026-10-20"),
        amount: dollars(1299.99),
        categoryId: "c-fun",
        categoryName: "Discretionary",
        own: false
      }
    ])
  })

  it("bought from the wish's own category is marked as its own; an uncategorized purchase reads as such", () => {
    expect(match([line("t1", "#wf ipad", 1299.99, { categoryId: "c-ipad" })]).bought[0]).toMatchObject({
      categoryId: "c-ipad",
      categoryName: 'iPad Air 11"',
      own: true
    })
    expect(match([line("t1", "#wf ray-ban", 400, { categoryId: null })]).bought[0]).toMatchObject({
      categoryId: "",
      categoryName: "Uncategorized",
      own: false
    })
    expect(match([line("t1", "#wf ray-ban", 400, { categoryId: "c-gone" })]).bought[0]).toMatchObject({
      categoryName: "a category YNAB no longer lists"
    })
  })
})

describe("paying a category back", () => {
  it("counts what was assigned to the category beyond what the plan already asks of it, from the purchase month on", () => {
    const months = [
      { month: day("2026-09-01"), assigned: dollars(5000) },
      { month: day("2026-10-01"), assigned: dollars(2500) },
      { month: day("2026-11-01"), assigned: dollars(1500) }
    ]

    expect(extraAssigned(months, () => dollars(2000), day("2026-10-01"))).toEqual(dollars(500))
    expect(extraAssigned(months, () => dollars(0), day("2026-10-01"))).toEqual(dollars(4000))
  })

  it("shares what came back between the wishes it paid for, in plan order, each up to what it owes", () => {
    const shares = repayments(
      [
        { wishId: ipad, categoryId: "c-fun", owed: dollars(900), on: day("2026-10-20") },
        { wishId: glasses, categoryId: "c-fun", owed: dollars(400), on: day("2026-10-25") },
        { wishId: fundOne, categoryId: "c-gift", owed: dollars(50), on: day("2026-10-25") }
      ],
      (categoryId) => (categoryId === "c-fun" ? dollars(1000) : dollars(0))
    )

    expect(shares.get(ipad)).toEqual(dollars(900))
    expect(shares.get(glasses)).toEqual(dollars(100))
    expect(shares.get(fundOne)).toEqual(dollars(0))
  })
})

const wish = (id: WishId, name: string, cost: number, saved: number | null): Wish => ({
  id,
  name: WishName.make(name),
  cost: { _tag: "Fixed", amount: dollars(cost) },
  priority: Priority.make(1),
  after: [],
  ...(saved === null ? {} : { saved: { amount: dollars(saved), asOf: day("2026-10-27") } })
})

const funMoney = {
  id: ExpenseId.make("01900000-0000-7000-8000-e00000000009"),
  name: ExpenseName.make("Fun money"),
  kind: "fun" as const,
  cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(2000) }] as const,
  startsOn: day("2026-01-01"),
  categoryId: "c-fun"
}

const boughtFrom = (wishId: WishId, amount: number, categoryId: string, own: boolean) => ({
  wishId,
  lineIds: ["t1"],
  on: day("2026-10-20"),
  amount: dollars(amount),
  categoryId,
  categoryName: own ? "iPad" : "Discretionary",
  own
})

const funMonths = (categoryId: string) =>
  categoryId === "c-fun" ? [{ month: day("2026-10-01"), assigned: dollars(2300) }] : []

describe("settling purchases on the plan", () => {
  it("a wish bought from another category keeps saving, counts what was put back there, and closes today once even", () => {
    const settled = (saved: number) =>
      settle({
        wishes: [wish(ipad, "iPad", 1200, saved), wish(glasses, "Glasses", 400, null)],
        bought: [boughtFrom(ipad, 1300, "c-fun", false)],
        expenses: [funMoney],
        monthsOf: funMonths,
        today: day("2026-10-27")
      })

    expect(settled(400).wishes[0]).toMatchObject({
      saved: { amount: dollars(700), asOf: day("2026-10-27") },
      bought: { amount: dollars(1300), categoryId: "c-fun", lineIds: ["t1"] }
    })
    expect(settled(400).closing).toEqual([])
    expect(settled(1000).closing).toEqual([{ id: ipad, on: day("2026-10-27") }])
    expect(settled(400).wishes[1]).toEqual(wish(glasses, "Glasses", 400, null))
  })

  it("a wish bought from its own savings closes on the day it was bought, and a purchase that's gone comes off", () => {
    const own = settle({
      wishes: [wish(ipad, "iPad", 1200, 1300)],
      bought: [boughtFrom(ipad, 1300, "c-ipad", true)],
      expenses: [],
      monthsOf: funMonths,
      today: day("2026-10-27")
    })

    const gone = settle({
      wishes: [{ ...wish(ipad, "iPad", 1200, 0), bought: { ...boughtFrom(ipad, 1300, "c-fun", false) } }],
      bought: [],
      expenses: [],
      monthsOf: funMonths,
      today: day("2026-10-27")
    })

    expect(own.closing).toEqual([{ id: ipad, on: day("2026-10-20") }])
    expect(gone.wishes[0]).toEqual(wish(ipad, "iPad", 1200, 0))
    expect(gone.closing).toEqual([])
  })

  it("nothing counts as put back into a category no expense in the plan is linked to, since its usual amount is unknown", () => {
    const settled = settle({
      wishes: [wish(glasses, "Glasses", 400, null)],
      bought: [boughtFrom(glasses, 400, "c-gift", false)],
      expenses: [funMoney],
      monthsOf: () => [{ month: day("2026-10-01"), assigned: dollars(50) }],
      today: day("2026-10-27")
    })

    expect(settled.wishes[0]?.saved).toBeUndefined()
    expect(settled.closing).toEqual([])
  })

  it("a wish bought from a linked category, with nothing saved yet, counts what was put back", () => {
    const settled = settle({
      wishes: [wish(glasses, "Glasses", 400, null)],
      bought: [boughtFrom(glasses, 400, "c-gift", false)],
      expenses: [{ ...funMoney, categoryId: "c-gift", amounts: [{ from: day("2026-01-01"), amount: dollars(0) }] }],
      monthsOf: () => [{ month: day("2026-10-01"), assigned: dollars(50) }],
      today: day("2026-10-27")
    })

    expect(settled.wishes[0]?.saved).toEqual({ amount: dollars(50), asOf: day("2026-10-27") })
    expect(settled.closing).toEqual([])
  })
})
