import { DateTime } from "effect"
import { DisplayName, Username } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"
import type { Appearance } from "@sth-life/framework/Appearance.ts"
import { ApiTokenId, ExpenseId, IncomeId, LumpSumId, UserId, WishId } from "../../kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { ExpenseName } from "../../domains/plan/Expense.ts"
import type { Expense, ExpenseKind } from "../../domains/plan/Expense.ts"
import { DayOfMonth, IncomeName, LumpSumName } from "../../domains/plan/Income.ts"
import { forecastView } from "../../domains/plan/Forecast.ts"
import type { ForecastView } from "../../domains/plan/Forecast.ts"
import { Priority, WishName } from "../../domains/plan/Wish.ts"
import type { Wish } from "../../domains/plan/Wish.ts"
import type { PlanView } from "../../features/plan/contract.ts"
import { defaultAllocation } from "../../domains/plan/Allocation.ts"
import type { Data } from "../app/model.ts"

const emptyPlanned: PlanView = {
  today: Day.make("2026-10-23"),
  schedule: null,
  cash: null,
  lumpSums: [],
  incomes: [],
  expenses: [],
  wishes: [],
  allocation: defaultAllocation,
  unmatched: []
}

const uuid = (prefix: string, index: number) =>
  `01900000-0000-7000-8000-${prefix}${String(index).padStart(12 - prefix.length, "0")}`

export const data = (
  appearance: Appearance = defaultPreferences.appearance,
  planned: PlanView = emptyPlanned
): Data => ({
  plan: planned,
  forecast: forecastView(planned, planned.today, Day.make("2029-10-23")),
  budget: null,
  profile: {
    profile: {
      userId: UserId.make(uuid("e", 1)),
      displayName: DisplayName.make("Shane"),
      username: Username.make("shane"),
      preferences: { ...defaultPreferences, appearance }
    },
    tokens: [
      {
        id: ApiTokenId.make(uuid("d", 1)),
        name: ApiTokenName.make("Claude Code"),
        createdAt: DateTime.makeUnsafe("2026-10-01T12:00:00Z")
      }
    ]
  }
})

const plannedDay = Day.make("2026-10-23")

const expenseId = (index: number) => ExpenseId.make(uuid("e", index))

const wishId = (index: number) => WishId.make(uuid("a", index))

const monthly = (
  index: number,
  name: string,
  kind: ExpenseKind,
  amount: number,
  onDay: number,
  extra: Partial<Expense> = {}
): Expense => ({
  id: expenseId(index),
  name: ExpenseName.make(name),
  kind,
  cadence: { _tag: "Monthly", day: DayOfMonth.make(onDay) },
  amounts: [{ from: Day.make("2026-01-01"), amount: dollars(amount) }],
  startsOn: Day.make("2026-01-01"),
  ...extra
})

const wish = (index: number, name: string, cost: Wish["cost"], extra: Partial<Wish> = {}): Wish => ({
  id: wishId(index),
  name: WishName.make(name),
  cost,
  priority: Priority.make(index),
  after: [],
  ...extra
})

const car: Expense = {
  ...monthly(3, "Car", "debt", 229, 1),
  cadence: { _tag: "Biweekly", from: Day.make("2026-10-30") },
  balance: { amount: dollars(12749), asOf: plannedDay }
}

const proposal = monthly(4, "Consumer proposal", "debt", 245, 1, {
  balance: { amount: dollars(10000), asOf: plannedDay }
})

export const plan: PlanView = {
  today: plannedDay,
  allocation: defaultAllocation,
  unmatched: [],
  schedule: {
    cadence: { _tag: "SemiMonthly" },
    landing: "dayBefore",
    amounts: [{ from: Day.make("2026-10-16"), net: dollars(7312.73) }]
  },
  cash: { cash: signedDollars(3000), floor: dollars(1000), countedOn: plannedDay },
  lumpSums: [
    {
      id: LumpSumId.make(uuid("c", 1)),
      name: LumpSumName.make("Tax refund"),
      amount: dollars(8432),
      day: Day.make("2027-03-15")
    },
    {
      id: LumpSumId.make(uuid("c", 2)),
      name: LumpSumName.make("Bonus"),
      amount: dollars(6777),
      day: Day.make("2027-04-15")
    }
  ],
  incomes: [],
  expenses: [
    monthly(1, "Rent", "bill", 1140, 1),
    monthly(2, "Gym", "bill", 329, 15, { endsOn: Day.make("2027-07-15") }),
    car,
    proposal,
    monthly(5, "Food delivery", "bill", 1127, 1),
    monthly(6, "Fun money", "fun", 2000, 1)
  ],
  wishes: [
    wish(1, "Tablet", { _tag: "Fixed", amount: dollars(1700) }),
    wish(2, "Meta Sunglasses Gen 2", { _tag: "Fixed", amount: dollars(587) }),
    wish(
      3,
      "Savings 2026",
      { _tag: "Fixed", amount: dollars(11000) },
      { deadline: Day.make("2026-12-31"), kind: "saving" }
    ),
    wish(4, "Pay off the trip", { _tag: "PaysOff", expenseId: proposal.id }),
    wish(5, "Pay off the loan", { _tag: "PaysOff", expenseId: car.id }),
    wish(6, "Buffer fund", { _tag: "Fixed", amount: dollars(30000) }, { kind: "saving" }),
    wish(7, "Electric board", { _tag: "Fixed", amount: dollars(5800) }),
    wish(8, "New laptop", { _tag: "Fixed", amount: dollars(5564) })
  ]
}

const bought = (on: string, amount: number, categoryName: string, own: boolean) => ({
  on: Day.make(on),
  amount: dollars(amount),
  categoryId: own ? "c-own" : "c-fun",
  categoryName,
  own,
  lineIds: ["t-1"]
})

export const withPurchases: PlanView = {
  ...plan,
  expenses: plan.expenses.map((each) => (each.kind === "fun" ? { ...each, categoryId: "c-fun" } : each)),
  wishes: plan.wishes.map((each, index) => {
    if (index === 0)
      return {
        ...each,
        saved: { amount: dollars(400), asOf: plan.today },
        bought: bought("2026-10-20", 1800, "Discretionary", false)
      }

    if (index === 1) return { ...each, bought: bought("2026-10-21", 587, "Meta Sunglasses Gen 2", true) }

    return each
  }),
  unmatched: [{ lineId: "t-9", day: Day.make("2026-10-22"), amount: signedDollars(80), memo: "Gift #wf" }]
}

export const forecastFor = (planned: PlanView = plan, until: Day = Day.make("2029-10-23")): ForecastView =>
  forecastView(planned, planned.today, until)

export const emptyPlan: PlanView = emptyPlanned

export const cashOnly: PlanView = {
  ...plan,
  schedule: null,
  lumpSums: [],
  cash: { cash: signedDollars(9000), floor: dollars(1000), countedOn: plannedDay }
}

export const averagePay: PlanView = {
  ...cashOnly,
  incomes: [
    {
      id: IncomeId.make(uuid("b", 1)),
      name: IncomeName.make("Tips"),
      cadence: { _tag: "Weekly", from: Day.make("2026-10-30") },
      landing: "onTheDay",
      amounts: [{ from: plannedDay, amount: dollars(1900) }],
      startsOn: plannedDay,
      estimate: true
    }
  ]
}
