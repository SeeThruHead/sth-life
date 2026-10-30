import { describe, expect, it } from "@effect/vitest"
import { Option } from "effect"
import type { Category } from "@sth-life/budget-contract/Budget.ts"
import { AccountId, CategoryId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import type { YnabPlan } from "../../domains/ynab/Plan.ts"
import { audit } from "./Audit.ts"
import { accountIdOf, categoryIdOf } from "./Copy.ts"

const november = Month.make("2026-11")
const october = Month.make("2026-10")

const category = (id: string, name: string): Category => ({
  id,
  category_group_id: "g",
  name,
  hidden: false,
  deleted: false,
  budgeted: 0,
  balance: 0,
  goal_type: null,
  goal_target: null,
  goal_cadence: null,
  goal_cadence_frequency: null,
  goal_day: null,
  goal_target_month: null
})

const plan: YnabPlan = {
  planName: "Household",
  accounts: [
    {
      id: "chequing",
      name: "Chequing",
      type: "checking",
      on_budget: true,
      closed: false,
      deleted: false,
      balance: 500
    },
    { id: "gone", name: "Gone", type: "checking", on_budget: true, closed: false, deleted: true, balance: 9 },
    {
      id: "new",
      name: "New",
      type: "cash",
      on_budget: true,
      closed: false,
      deleted: false,
      balance: 0,
      cleared_balance: 0
    }
  ],
  groups: [
    {
      id: "g",
      name: "Spending",
      hidden: false,
      deleted: false,
      categories: [
        category("rent", "Rent"),
        category("fun", "Fun"),
        category("quiet", "Quiet"),
        category("unseen", "Unseen")
      ]
    }
  ],
  payees: [],
  months: [
    {
      month: "2026-11-01",
      to_be_budgeted: 100,
      categories: [
        { id: "rent", name: "Rent", budgeted: 10, activity: -5, balance: 5, deleted: false },
        { id: "fun", name: "Fun", budgeted: 0, activity: 0, balance: 7, deleted: false },
        { id: "quiet", name: "Quiet", budgeted: 0, activity: 0, balance: 0, deleted: false },
        { id: "unseen", name: "Unseen", budgeted: 0, activity: 0, balance: 2, deleted: false },
        { id: "inflow", name: "Inflow: Ready to Assign", budgeted: 0, activity: 0, balance: 3, deleted: false },
        { id: "old", name: "Old", budgeted: 1, activity: 0, balance: 1, deleted: true }
      ]
    }
  ],
  transactions: [],
  scheduled: []
}

const standing = {
  accounts: [
    { accountId: AccountId.make(accountIdOf("chequing")), cleared: milliunits(400), working: milliunits(500) }
  ],
  categories: [
    {
      categoryId: CategoryId.make(categoryIdOf("rent")),
      month: november,
      assigned: milliunits(10),
      activity: milliunits(-6),
      available: milliunits(4)
    },
    {
      categoryId: CategoryId.make(categoryIdOf("fun")),
      month: october,
      assigned: milliunits(9),
      activity: milliunits(-9),
      available: milliunits(7)
    },
    {
      categoryId: CategoryId.make(categoryIdOf("quiet")),
      month: october,
      assigned: milliunits(0),
      activity: milliunits(-2),
      available: milliunits(-2)
    }
  ],
  ready: Option.none()
}

describe("auditing the copy against YNAB", () => {
  it("lists every account, category and Ready to Assign amount that differs, reading a quiet month as carried over", () => {
    expect(audit(plan, november, standing)).toEqual([
      { what: "account", name: "Chequing", field: "cleared", ynab: 500, budget: 400 },
      { what: "category", name: "Rent", field: "activity", ynab: -5, budget: -6 },
      { what: "category", name: "Rent", field: "available", ynab: 5, budget: 4 },
      { what: "category", name: "Unseen", field: "available", ynab: 2, budget: 0 },
      { what: "ready", name: "Ready to Assign", field: "ready", ynab: 100, budget: 0 }
    ])
  })

  it("compares only the accounts when YNAB has no detail for the month", () => {
    expect(audit({ ...plan, months: [] }, november, standing)).toEqual([
      { what: "account", name: "Chequing", field: "cleared", ynab: 500, budget: 400 }
    ])
  })
})
