import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import type { BudgetCategory, BudgetSchedule, WishCategory } from "./Snapshot.ts"
import { madeByWishFarm, syncPlan } from "./Sync.ts"

const category = (id: string, name: string, extra: Partial<WishCategory> = {}): WishCategory => ({
  categoryId: id,
  name,
  group: "farm",
  target: null,
  balance: dollars(0),
  months: [],
  ...extra
})

const schedule = (id: string, memo: string): BudgetSchedule => ({
  id,
  payee: "Tablet",
  amount: dollars(2203.1),
  inflow: false,
  frequency: "never",
  next: Day.make("2026-11-13"),
  categoryId: "c-tablet",
  categoryName: "Tablet",
  wish: true,
  memo,
  accountId: "a-cash",
  payeeId: null
})

const oct = Day.make("2026-10-01")

const planFor = (...args: [Parameters<typeof syncPlan>[0], Parameters<typeof syncPlan>[1]]) => syncPlan(...args, oct)

const day = Day.make

const categories = [category("c-tablet", "Tablet"), category("c-savings", "Savings 2026")]

describe("keeping YNAB in step with the plan", () => {
  it("knows the scheduled transactions it made by their memo", () => {
    expect(madeByWishFarm("Wish Farm: w-tablet")).toBe(true)
    expect(madeByWishFarm("Groceries")).toBe(false)
  })

  it("a wish the plan funds this month gets a target of exactly that much, with no date", () => {
    expect(
      planFor(
        [
          { name: "Tablet", thisMonth: dollars(529.63) },
          { name: "Savings 2026", thisMonth: dollars(0) }
        ],
        { completeGroupId: null, schedules: [], wishCategories: categories, categories: [] }
      ).changes
    ).toEqual([
      { _tag: "SetTarget", categoryId: "c-tablet", name: "Tablet", target: { amount: dollars(529.63), by: null } }
    ])
  })

  it("counts what's already been assigned to it this month, so YNAB asks only for the rest", () => {
    const moved = category("c-savings", "Savings 2026", {
      months: [
        { month: day("2026-09-01"), assigned: dollars(700), heldBefore: dollars(0) },
        { month: oct, assigned: dollars(5000), heldBefore: dollars(700) }
      ]
    })

    const pulled = category("c-tablet", "Tablet", {
      months: [{ month: oct, assigned: -30000, heldBefore: dollars(900) }]
    })

    expect(
      planFor(
        [
          { name: "Savings 2026", thisMonth: dollars(1031.89) },
          { name: "Tablet", thisMonth: dollars(100) }
        ],
        { completeGroupId: null, schedules: [], wishCategories: [moved, pulled], categories: [] }
      ).changes
    ).toEqual([
      {
        _tag: "SetTarget",
        categoryId: "c-savings",
        name: "Savings 2026",
        target: { amount: dollars(6031.89), by: null }
      },
      { _tag: "SetTarget", categoryId: "c-tablet", name: "Tablet", target: { amount: dollars(100), by: null } }
    ])
  })

  it("a wish the plan isn't funding this month loses any target it had", () => {
    const dated = [
      category("c-savings", "Savings 2026", { target: { amount: dollars(16000), by: Day.make("2026-12-15") } })
    ]

    expect(
      planFor([{ name: "Savings 2026", thisMonth: dollars(0) }], {
        completeGroupId: null,
        schedules: [],
        wishCategories: dated,
        categories: []
      }).changes
    ).toEqual([{ _tag: "SetTarget", categoryId: "c-savings", name: "Savings 2026", target: null }])
  })

  it("changes nothing when the target already matches, and leaves wishes without a Wish Farm category alone", () => {
    const matching = [category("c-tablet", "Tablet", { target: { amount: dollars(529.63), by: null } })]

    expect(
      planFor(
        [
          { name: "Tablet", thisMonth: dollars(529.63) },
          { name: "Boat", thisMonth: dollars(100) }
        ],
        { completeGroupId: null, schedules: [], wishCategories: matching, categories: [] }
      ).changes
    ).toEqual([])
    expect(
      planFor([{ name: "Tablet", thisMonth: dollars(5) }], {
        completeGroupId: null,
        schedules: [],
        wishCategories: [category("c-tablet", "Tablet", { group: "list" })],
        categories: []
      }).changes
    ).toEqual([])
  })

  it("removes every scheduled transaction it made before, and never touches anyone else's", () => {
    expect(
      planFor([], {
        completeGroupId: null,
        schedules: [schedule("s1", "Wish Farm: w-tablet"), schedule("s-rent", "rent")],
        wishCategories: [],
        categories: []
      }).changes
    ).toEqual([{ _tag: "Unschedule", id: "s1", name: "Tablet" }])
  })

  it("a debt that's over has its category moved to Wishes Funded before its schedule is removed", () => {
    const landlord = {
      ...schedule("s-landlord", "Landlord payment"),
      categoryId: "c-landlord",
      categoryName: "Landlord"
    }

    const unfiled = { ...schedule("s-loose", "Loose payment"), categoryId: null, categoryName: "Loose" }

    expect(
      syncPlan(
        [],
        { completeGroupId: "g-done", schedules: [landlord, unfiled], wishCategories: [], categories: [] },
        oct,
        ["s-landlord", "s-loose"]
      ).changes
    ).toEqual([
      { _tag: "MoveCategory", categoryId: "c-landlord", groupId: "g-done", name: "Landlord" },
      { _tag: "Unschedule", id: "s-landlord", name: "Landlord" },
      { _tag: "Unschedule", id: "s-loose", name: "Loose" }
    ])
    expect(
      syncPlan([], { completeGroupId: null, schedules: [landlord], wishCategories: [], categories: [] }, oct, [
        "s-landlord"
      ]).changes
    ).toEqual([{ _tag: "Unschedule", id: "s-landlord", name: "Landlord" }])
  })
})

const spending = (target: BudgetCategory["target"]): BudgetCategory => ({
  categoryId: "c-discretionary",
  name: "Discretionary",
  target,
  months: []
})

const current = (target: BudgetCategory["target"]) => ({
  completeGroupId: null,
  schedules: [],
  wishCategories: [],
  categories: [spending(target)]
})

const fun = (thisMonth: number) => [{ categoryId: "c-discretionary", name: "Fun money", thisMonth: dollars(thisMonth) }]

describe("keeping a category the plan spends from in step", () => {
  it("the category fun money is spent from gets this month's fun money as its target", () => {
    expect(syncPlan([], current(null), oct, [], fun(2000)).changes).toEqual([
      {
        _tag: "SetTarget",
        categoryId: "c-discretionary",
        name: "Fun money",
        target: { amount: dollars(2000), by: null }
      }
    ])
  })

  it("a target that already matches is left alone, and one with nothing due this month is cleared", () => {
    expect(syncPlan([], current({ amount: dollars(2000), by: null }), oct, [], fun(2000)).changes).toEqual([])
    expect(syncPlan([], current({ amount: dollars(2000), by: null }), oct, [], fun(0)).changes).toEqual([
      { _tag: "SetTarget", categoryId: "c-discretionary", name: "Fun money", target: null }
    ])
  })

  it("a category YNAB no longer has is skipped", () => {
    expect(syncPlan([], { ...current(null), categories: [] }, oct, [], fun(2000)).changes).toEqual([])
  })

  it("a wish bought early from the category clears its own target and adds this month's share to that category's", () => {
    const wishes = [
      { name: "Tablet", thisMonth: dollars(300), paidFrom: "c-discretionary" },
      { name: "Savings 2026", thisMonth: dollars(100), paidFrom: null }
    ]

    const now = {
      ...current(null),
      wishCategories: [
        category("c-tablet", "Tablet", { target: { amount: dollars(300), by: null } }),
        category("c-savings", "Savings 2026")
      ]
    }

    expect(syncPlan(wishes, now, oct, [], fun(2000)).changes).toEqual([
      { _tag: "SetTarget", categoryId: "c-tablet", name: "Tablet", target: null },
      { _tag: "SetTarget", categoryId: "c-savings", name: "Savings 2026", target: { amount: dollars(100), by: null } },
      {
        _tag: "SetTarget",
        categoryId: "c-discretionary",
        name: "Fun money",
        target: { amount: dollars(2300), by: null }
      }
    ])
    expect(
      syncPlan([{ name: "Tablet", thisMonth: dollars(300), paidFrom: "c-discretionary" }], now, oct).changes
    ).toContainEqual({
      _tag: "SetTarget",
      categoryId: "c-discretionary",
      name: "Tablet",
      target: { amount: dollars(300), by: null }
    })
  })
})
