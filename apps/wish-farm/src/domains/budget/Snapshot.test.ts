import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { planFrom } from "./Snapshot.ts"
import type { BudgetSnapshot } from "./Snapshot.ts"

const day = Day.make

const rentTarget = {
  categoryId: "c-rent",
  name: "🏠 Housing",
  amount: dollars(1149.14),
  due: { _tag: "Monthly" as const, day: 31 },
  monthly: dollars(1149.14),
  once: null,
  wish: false
}

const snapshot: BudgetSnapshot = {
  cash: signedDollars(5.26),
  completeGroupId: null,
  accounts: [],
  schedules: [
    {
      id: "s-pay",
      payee: "Income Employer",
      amount: dollars(7312.73),
      inflow: true,
      frequency: "twiceAMonth",
      next: day("2026-10-30"),
      categoryId: null,
      categoryName: "Inflow: Ready to Assign",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-gig",
      payee: "Gig",
      amount: dollars(192.34),
      inflow: true,
      frequency: "monthly",
      next: day("2026-11-09"),
      categoryId: null,
      categoryName: "Inflow: Ready to Assign",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-rent",
      payee: "Rent",
      amount: dollars(1149.14),
      inflow: false,
      frequency: "monthly",
      next: day("2026-10-31"),
      categoryId: "c-rent",
      categoryName: "🏠 Housing",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-car",
      payee: "Sample Payee",
      amount: dollars(226.07),
      inflow: false,
      frequency: "everyOtherWeek",
      next: day("2026-11-05"),
      categoryId: "c-car",
      categoryName: "Car Loan Payment - 1st",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-streaming",
      payee: "Streaming",
      amount: dollars(145.05),
      inflow: false,
      frequency: "yearly",
      next: day("2026-11-08"),
      categoryId: "c-streaming",
      categoryName: "Streaming - Nov 1st",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-weekly",
      payee: "Coffee",
      amount: dollars(5),
      inflow: false,
      frequency: "weekly",
      next: day("2026-10-27"),
      categoryId: "c-coffee",
      categoryName: "Coffee",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-dentist",
      payee: "Dentist",
      amount: dollars(200),
      inflow: false,
      frequency: "never",
      next: day("2026-11-20"),
      categoryId: null,
      categoryName: "Dental",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-tablet",
      payee: "Apple",
      amount: dollars(2203.1),
      inflow: false,
      frequency: "never",
      next: day("2026-11-13"),
      categoryId: "c-tablet",
      categoryName: "Tablet",
      wish: true,
      memo: "",
      accountId: "a1",
      payeeId: null
    }
  ],
  targets: [
    rentTarget,
    {
      categoryId: "c-car",
      name: "Car Loan Payment - 1st",
      amount: dollars(451.78),
      due: { _tag: "Monthly", day: 1 },
      monthly: dollars(451.78),
      once: null,
      wish: false
    },
    {
      categoryId: "c-grocery",
      name: "🛒 Groceries",
      amount: dollars(100),
      due: null,
      monthly: dollars(100),
      once: null,
      wish: false
    },
    {
      categoryId: "c-musicapp",
      name: "Music app - Dec 1st",
      amount: dollars(83.33),
      due: null,
      monthly: dollars(83.33),
      once: null,
      wish: false
    },
    {
      categoryId: "c-claude",
      name: "Claude - 26th ",
      amount: dollars(308.6),
      due: { _tag: "Monthly", day: 25 },
      monthly: dollars(308.6),
      once: null,
      wish: false
    },
    {
      categoryId: "c-blank",
      name: "Blank monthly target",
      amount: dollars(0),
      due: { _tag: "Monthly", day: 31 },
      monthly: dollars(0),
      once: null,
      wish: false
    },
    {
      categoryId: "c-costco",
      name: "Sample Target",
      amount: dollars(150),
      due: { _tag: "Yearly", month: 7, day: 1 },
      monthly: dollars(12.5),
      once: null,
      wish: false
    },
    {
      categoryId: "c-tax",
      name: "Annual fees",
      amount: dollars(400),
      due: null,
      monthly: dollars(0),
      once: { day: day("2026-11-30"), amount: dollars(400) },
      wish: false
    },
    {
      categoryId: "c-tablet",
      name: "Tablet",
      amount: dollars(2203.1),
      due: { _tag: "Monthly", day: 13 },
      monthly: dollars(0),
      once: { day: day("2026-11-13"), amount: dollars(2203.1) },
      wish: true
    }
  ],
  wishCategories: [],
  categories: [],
  lines: [],
  held: []
}

const rollup = (assigned?: ReadonlySet<string>) =>
  planFrom(snapshot, day("2026-10-24"), assigned).expenses.find((expense) => expense.budgetId === "targets")

describe("a budget turned into a plan", () => {
  it("scheduled inflows become income on the budget's days and cadence, from the budget's next scheduled payday", () => {
    expect(planFrom(snapshot, day("2026-10-24")).incomes).toEqual([
      {
        budgetId: "s-pay",
        name: "Income Employer",
        cadence: { _tag: "SemiMonthly" },
        amount: dollars(7312.73),
        next: day("2026-10-30")
      },
      {
        budgetId: "s-gig",
        name: "Gig",
        cadence: { _tag: "Monthly", day: 9 },
        amount: dollars(192.34),
        next: day("2026-11-09")
      }
    ])
  })

  it("money already in the categories that pay the plan's bills comes along to pay them; a wish's or an unplanned category's money doesn't, and cash stays Ready to Assign", () => {
    const held = [
      { categoryId: "c-rent", balance: dollars(1583.11) },
      { categoryId: "c-grocery", balance: dollars(100) },
      { categoryId: "c-fun", balance: dollars(300) },
      { categoryId: "c-tablet", balance: dollars(900) },
      { categoryId: "c-coffee", balance: dollars(20) },
      { categoryId: "c-unplanned", balance: dollars(50) }
    ]

    const pulled = planFrom({ ...snapshot, held }, day("2026-10-24"), new Set(["c-fun"]))

    expect(pulled.held).toEqual([
      { categoryId: "c-rent", amount: dollars(1583.11) },
      { categoryId: "c-grocery", amount: dollars(100) },
      { categoryId: "c-fun", amount: dollars(300) }
    ])
    expect(pulled.cash).toBe(signedDollars(5.26))
  })

  it("a weekly scheduled inflow is weekly income from its next date", () => {
    const pay = snapshot.schedules[0]
    const weekly = pay === undefined ? [] : [{ ...pay, frequency: "weekly", next: day("2026-10-30") }]

    expect(planFrom({ ...snapshot, schedules: weekly }, day("2026-10-24")).incomes.map((each) => each.cadence)).toEqual(
      [{ _tag: "Weekly", from: "2026-10-30" }]
    )
  })

  it("scheduled outflows are named expenses; a target with no schedule is a bill on its due date, monthly or yearly; targets with no due date add up into one; a dated target is a one-off; wish groups are left out", () => {
    const { expenses, skipped, cash } = planFrom(snapshot, day("2026-10-24"))

    expect(expenses).toEqual([
      {
        budgetId: "s-rent",
        name: "🏠 Housing",
        cadence: { _tag: "Monthly", day: 31 },
        amount: dollars(1149.14),
        categoryIds: ["c-rent"]
      },
      {
        budgetId: "s-car",
        name: "Car Loan Payment - 1st",
        cadence: { _tag: "Biweekly", from: "2026-11-05" },
        amount: dollars(226.07),
        categoryIds: ["c-car"]
      },
      {
        budgetId: "s-streaming",
        name: "Streaming - Nov 1st",
        cadence: { _tag: "Yearly", month: 11, day: 8 },
        amount: dollars(145.05),
        categoryIds: ["c-streaming"]
      },
      {
        budgetId: "s-dentist",
        name: "Dental",
        cadence: { _tag: "Once", day: "2026-11-20" },
        amount: dollars(200),
        categoryIds: []
      },
      {
        budgetId: "target:c-tax",
        name: "Annual fees",
        cadence: { _tag: "Once", day: "2026-11-30" },
        amount: dollars(400),
        categoryIds: ["c-tax"]
      },
      {
        budgetId: "target:c-claude",
        name: "Claude - 26th",
        cadence: { _tag: "Monthly", day: 25 },
        amount: dollars(308.6),
        categoryIds: ["c-claude"]
      },
      {
        budgetId: "target:c-costco",
        name: "Sample Target",
        cadence: { _tag: "Yearly", month: 7, day: 1 },
        amount: dollars(150),
        categoryIds: ["c-costco"]
      },
      {
        budgetId: "targets",
        name: "Other budget targets",
        cadence: { _tag: "Monthly", day: 1 },
        amount: dollars(183.33),
        categoryIds: ["c-grocery", "c-musicapp"]
      }
    ])
    expect(skipped).toEqual(["Coffee (weekly)"])
    expect(cash).toBe(dollars(5.26))
  })

  it("with nothing left over to add up, there is no roll-up expense", () => {
    expect(
      planFrom(
        {
          cash: signedDollars(0),
          completeGroupId: null,
          accounts: [],
          schedules: [],
          targets: [],
          wishCategories: [],
          categories: [],
          lines: [],
          held: []
        },
        day("2026-10-24")
      )
    ).toEqual({
      cash: signedDollars(0),
      held: [],
      incomes: [],
      expenses: [],
      skipped: []
    })
  })

  it("names are trimmed, and schedules that share a category are named by payee", () => {
    const shared = (id: string, payee: string) => ({
      id,
      payee,
      amount: dollars(10),
      inflow: false,
      frequency: "monthly" as const,
      next: day("2026-11-03"),
      categoryId: "c-disc",
      categoryName: "Discretionary",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    })

    const plan = planFrom(
      {
        cash: signedDollars(0),
        completeGroupId: null,
        accounts: [],
        schedules: [
          shared("s-plan", "Charity"),
          shared("s-raid", "Community chat"),
          { ...shared("s-claude", " Claude "), categoryId: "c-claude", categoryName: "Software - 26 " }
        ],
        targets: [],
        wishCategories: [],
        categories: [],
        lines: [],
        held: []
      },
      day("2026-10-24")
    )

    expect(plan.expenses.map((expense) => expense.name)).toEqual(["Charity", "Community chat", "Software - 26"])
  })

  it("a category the plan already assigns to, like the one fun money is spent from, isn't counted again in the other targets", () => {
    expect(rollup()?.amount).toEqual(dollars(183.33))
    expect(rollup(new Set(["c-grocery"]))?.amount).toEqual(dollars(83.33))
    expect(rollup(new Set(["c-grocery", "c-musicapp"]))).toBeUndefined()
  })
})
