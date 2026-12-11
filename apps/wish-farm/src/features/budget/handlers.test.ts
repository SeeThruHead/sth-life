import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, goodBudgetToken, signedIn, TestServices } from "../../../test/support.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseName } from "../../domains/plan/Expense.ts"
import { DayOfMonth } from "../../domains/plan/Income.ts"
import { WishName } from "../../domains/plan/Wish.ts"
import { dollars } from "../../kernel/Money.ts"
import * as Plan from "../plan/handlers.ts"
import * as Budget from "./handlers.ts"

describe("budget actions", () => {
  it.effect("connect a budget, refresh the plan from it, see the connection, then disconnect", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)

      const before = yield* Budget.refreshFromBudget.run({}).pipe(run)
      const connected = yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)
      const refreshed = yield* Budget.refreshFromBudget.run({}).pipe(run)
      const again = yield* Budget.refreshFromBudget.run({ source: "ynab" }).pipe(run)
      const plan = yield* Plan.getPlan.run({}).pipe(run)
      const shown = yield* Budget.getBudgetConnection.run({}).pipe(run)
      yield* Budget.disconnectBudget.run({}).pipe(run)

      assert.deepStrictEqual(before, { connected: false, incomes: 0, expenses: 0, removed: 0, skipped: [] })
      assert.strictEqual(connected.planName, "PAYEE")
      assert.deepStrictEqual(refreshed, {
        connected: true,
        bought: [],
        unmatched: 0,
        incomes: 1,
        expenses: 2,
        removed: 0,
        skipped: [
          "Coffee (weekly)",
          "A category name far too long to be an expense name in wish-farm, which stops at eighty"
        ],
        targets: {
          changes: [{ categoryId: "c-steam", name: "Drone", now: { amount: dollars(500), by: null }, want: null }],
          missing: [],
          extra: ["Kayak - 1200", "Drone"]
        },
        ynab: { changes: [] }
      })
      assert.deepStrictEqual(again, refreshed)
      assert.deepStrictEqual(
        [plan.incomes.map((each) => each.name), plan.expenses.map((each) => each.name), plan.cash?.cash],
        [["Income Employer"], ["🏠 Housing", "Other budget targets"], 526]
      )
      assert.deepStrictEqual(shown, connected)
      const connection = yield* Budget.getBudgetConnection.run({}).pipe(run)
      assert.isNull(connection)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a token the budget refuses is not connected", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      const refused = yield* Effect.flip(Budget.connectBudget.run({ token: "nope" }).pipe(run))

      assert.strictEqual(refused.message, "The budget can't be reached: YNAB refused the token")
      const connection = yield* Budget.getBudgetConnection.run({}).pipe(run)
      assert.isNull(connection)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "refreshing proposes Wish Farm targets for the wishes funded next, a pay-off costing its debt's balance",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        const day = Day.make
        yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)

        const loan = yield* Plan.addExpense
          .run({
            name: ExpenseName.make("Loan"),
            kind: "debt",
            cadence: { _tag: "Monthly", day: DayOfMonth.make(1) },
            amount: dollars(100),
            balance: { amount: dollars(300), asOf: day("2026-10-23") }
          })
          .pipe(run)

        const gym = yield* Plan.addExpense
          .run({
            name: ExpenseName.make("Gym"),
            kind: "bill",
            cadence: { _tag: "Monthly", day: DayOfMonth.make(2) },
            amount: dollars(10)
          })
          .pipe(run)

        const gone = yield* Plan.addExpense
          .run({
            name: ExpenseName.make("Gone"),
            kind: "bill",
            cadence: { _tag: "Monthly", day: DayOfMonth.make(3) },
            amount: dollars(10)
          })
          .pipe(run)

        yield* Plan.addWish
          .run({ name: WishName.make("Kayak"), cost: { _tag: "Fixed", amount: dollars(1200) } })
          .pipe(run)
        yield* Plan.addWish
          .run({ name: WishName.make("Drone"), cost: { _tag: "PaysOff", expenseId: loan.id } })
          .pipe(run)
        yield* Plan.addWish
          .run({ name: WishName.make("Gym out"), cost: { _tag: "PaysOff", expenseId: gym.id } })
          .pipe(run)
        yield* Plan.addWish
          .run({ name: WishName.make("Gone out"), cost: { _tag: "PaysOff", expenseId: gone.id } })
          .pipe(run)
        yield* Plan.removeExpense.run({ expenseId: gone.id }).pipe(run)
        yield* Plan.addWish
          .run({ name: WishName.make("Moon"), cost: { _tag: "Fixed", amount: dollars(9_000_000) } })
          .pipe(run)

        const refreshed = yield* Budget.refreshFromBudget.run({}).pipe(run)
        const forecast = yield* Plan.getForecast.run({}).pipe(run)
        const kayakDay = forecast.funded.find((funded) => funded.name === "Kayak")?.day

        assert.deepStrictEqual(refreshed.targets, {
          changes: [
            {
              categoryId: "c-kayak",
              name: "Kayak - 1200",
              now: null,
              want: { amount: dollars(1200), by: kayakDay ?? null }
            },
            {
              categoryId: "c-steam",
              name: "Drone",
              now: { amount: dollars(500), by: null },
              want: { amount: dollars(300), by: kayakDay ?? null }
            }
          ],
          missing: ["Gym out", "Gone out", "Moon"],
          extra: []
        })
        assert.isDefined(kayakDay)
      }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "fun money linked to the category it's spent from: the category is listed, its own target stops counting as another expense, and YNAB is asked to set it",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        const unconnected = yield* Budget.getBudgetCategories.run({}).pipe(run)
        yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)
        const listed = yield* Budget.getBudgetCategories.run({ source: "ynab" }).pipe(run)

        const fun = yield* Plan.addExpense
          .run({
            name: ExpenseName.make("Fun money"),
            kind: "fun",
            cadence: { _tag: "Monthly", day: DayOfMonth.make(28) },
            amount: dollars(2000),
            categoryId: "c-grocery"
          })
          .pipe(run)

        const refreshed = yield* Budget.refreshFromBudget.run({}).pipe(run)
        const plan = yield* Plan.getPlan.run({}).pipe(run)

        assert.deepStrictEqual(unconnected, [])
        assert.deepStrictEqual(listed, [
          { categoryId: "c-grocery", name: "🛒 Groceries" },
          { categoryId: "c-fun", name: "Discretionary" }
        ])
        assert.strictEqual(fun.categoryId, "c-grocery")
        assert.deepStrictEqual(
          plan.expenses.map((each) => each.name),
          ["Fun money", "🏠 Housing"]
        )
        assert.deepStrictEqual(refreshed.ynab, {
          changes: [{ kind: "target", name: "Fun money", amount: dollars(2000), date: null }]
        })
      }).pipe(Effect.provide(TestServices))
  )
})
