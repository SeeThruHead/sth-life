import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer, Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { atNow, breakStoreTable, corruptStoreRows, Infrastructure } from "../../../test/support.ts"
import { ExpenseId, IncomeId, LumpSumId, UserId, WishId } from "../../kernel/Ids.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { ExpenseName } from "./Expense.ts"
import { DayOfMonth, IncomeName, LumpSumName } from "./Income.ts"
import { Plan } from "./Plan.ts"
import { WishName } from "./Wish.ts"

const TestLayer = Plan.layer.pipe(Layer.provideMerge(Infrastructure))

const day = Day.make
const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")
const other = UserId.make("01900000-0000-7000-8000-0000000000bb")
const missingExpense = ExpenseId.make("01900000-0000-7000-8000-e000000000ee")
const missingWish = WishId.make("01900000-0000-7000-8000-a000000000ee")
const missingIncome = IncomeId.make("01900000-0000-7000-8000-b000000000ee")
const missingLump = LumpSumId.make("01900000-0000-7000-8000-c000000000ee")

const rent = {
  name: ExpenseName.make("Rent"),
  kind: "bill" as const,
  cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(1140) }] as const,
  startsOn: day("2026-01-01")
}

const dies = <A, E>(effect: Effect.Effect<A, E>) => Effect.map(Effect.exit(effect), Exit.hasDies)

const fixed = (name: string, amount: number) => ({
  name: WishName.make(name),
  cost: { _tag: "Fixed" as const, amount: dollars(amount) },
  after: []
})

const nothingSaved = (): undefined => undefined

const inYnab = (name: string) => (name === "Savings 2026" ? dollars(5020) : undefined)

const noPurchases = { lines: [], categories: [], ownCategory: () => undefined, monthsOf: () => [], held: [] }

describe("Plan", () => {
  it.effect("keeps the pay schedule, the cash count and lump sums, for each person apart", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan

      const schedule = {
        cadence: { _tag: "SemiMonthly" as const },
        landing: "dayBefore" as const,
        amounts: [{ from: day("2026-10-16"), net: dollars(7312.73) }] as const
      }

      yield* plan.setSchedule(userId, schedule)
      yield* plan.countCash(userId, { cash: signedDollars(2500), floor: dollars(500), countedOn: day("2026-10-23") })

      const bonus = yield* plan.addLumpSum(userId, {
        name: LumpSumName.make("Bonus"),
        amount: dollars(6777),
        day: day("2027-04-15")
      })

      const saved = yield* plan.saved(userId)

      assert.deepStrictEqual(Option.getOrThrow(saved.schedule), schedule)
      assert.strictEqual(Option.getOrThrow(saved.cash).floor, dollars(500))
      assert.deepStrictEqual(saved.lumpSums, [bonus])
      assert.isTrue(Option.isNone((yield* plan.saved(other)).schedule))

      yield* plan.removeLumpSum(userId, bonus.id)
      assert.lengthOf((yield* plan.saved(userId)).lumpSums, 0)
      assert.strictEqual((yield* plan.removeLumpSum(userId, missingLump).pipe(Effect.flip))._tag, "LumpSumNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect(
    "syncing from a budget adds, updates in place and removes linked entries, leaves the rest, and sets cash",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const plan = yield* Plan
        const today = day("2026-10-24")
        yield* plan.countCash(userId, { cash: signedDollars(1), floor: dollars(500), countedOn: today })
        const fun = yield* plan.addExpense(userId, { ...rent, name: ExpenseName.make("Fun money") })

        const pay = {
          budgetId: "s-pay",
          name: IncomeName.make("Income Employer"),
          cadence: { _tag: "SemiMonthly" as const },
          amount: dollars(7312.73),
          next: day("2026-10-30")
        }

        const car = {
          budgetId: "s-car",
          name: ExpenseName.make("Car loan"),
          cadence: { _tag: "Biweekly" as const, from: day("2026-11-05") },
          amount: dollars(226.07),
          categoryIds: ["c-car"]
        }

        const old = { ...car, budgetId: "s-old", name: ExpenseName.make("Cancelled") }

        const oldPay = { ...pay, budgetId: "s-old-pay", name: IncomeName.make("Old job") }

        const first = yield* plan.syncFromBudget(
          userId,
          {
            cash: signedDollars(5.26),
            incomes: [pay, oldPay],
            expenses: [car, old],
            savedFor: nothingSaved,
            ...noPurchases
          },
          today
        )

        const carId = (yield* plan.saved(userId)).expenses.find((each) => each.budgetId === "s-car")?.id

        const second = yield* plan.syncFromBudget(
          userId,
          {
            cash: signedDollars(10),
            incomes: [{ ...pay, amount: dollars(7500) }],
            expenses: [car],
            savedFor: nothingSaved,
            ...noPurchases,
            held: [{ categoryId: "c-car", amount: dollars(452.14) }]
          },
          day("2026-10-25")
        )

        const after = yield* plan.saved(userId)

        assert.deepStrictEqual([first.incomes, first.expenses, first.removed], [2, 2, 0])
        assert.deepStrictEqual([second.incomes, second.expenses, second.removed], [1, 1, 2])
        assert.deepStrictEqual(second.funding, [])
        assert.deepStrictEqual(
          after.expenses.map((each) => each.name),
          ["Fun money", "Car loan"]
        )
        assert.strictEqual(after.expenses.find((each) => each.budgetId === "s-car")?.id, carId)
        assert.deepStrictEqual(
          after.incomes[0]?.amounts.map((each) => each.amount),
          [dollars(7312.73), dollars(7500)]
        )
        assert.deepStrictEqual(Option.getOrThrow(after.cash), {
          cash: signedDollars(10),
          floor: dollars(500),
          countedOn: day("2026-10-25"),
          held: [{ categoryId: "c-car", amount: dollars(452.14) }]
        })
        assert.deepStrictEqual(after.expenses.find((each) => each.budgetId === "s-car")?.fundedFrom, ["c-car"])
        assert.strictEqual(fun.budgetId, undefined)

        const fresh = UserId.make("01900000-0000-7000-8000-000000000077")
        yield* plan.syncFromBudget(
          fresh,
          { cash: signedDollars(1), incomes: [], expenses: [], savedFor: nothingSaved, ...noPurchases },
          today
        )
        assert.deepStrictEqual(Option.getOrThrow((yield* plan.saved(fresh)).cash).floor, dollars(0))
      }).pipe(Effect.provide(TestLayer))
  )

  it.effect("syncing from a budget records what's saved toward each wish, only when it changed", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan
      const today = day("2026-10-24")

      const savings = yield* plan.addWish(userId, {
        name: WishName.make("Savings 2026"),
        cost: { _tag: "Fixed", amount: dollars(11000) },
        after: []
      })

      const tent = yield* plan.addWish(userId, {
        name: WishName.make("Kayak"),
        cost: { _tag: "Fixed", amount: dollars(1200) },
        after: []
      })

      const synced = yield* plan.syncFromBudget(
        userId,
        { cash: signedDollars(1), incomes: [], expenses: [], savedFor: inYnab, ...noPurchases },
        today
      )

      const wishes = (yield* plan.saved(userId)).wishes

      assert.deepStrictEqual(wishes.find((wish) => wish.id === savings.id)?.saved, {
        amount: dollars(5020),
        asOf: today
      })
      assert.isUndefined(wishes.find((wish) => wish.id === tent.id)?.saved)
      assert.deepStrictEqual(
        synced.funding.map((each) => each.name),
        ["Savings 2026", "Kayak"]
      )

      yield* plan.syncFromBudget(
        userId,
        { cash: signedDollars(1), incomes: [], expenses: [], savedFor: inYnab, ...noPurchases },
        day("2026-10-25")
      )
      assert.deepStrictEqual((yield* plan.saved(userId)).wishes.find((wish) => wish.id === savings.id)?.saved, {
        amount: dollars(5020),
        asOf: today
      })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect(
    "income is a list: added, changed in place keeping its history and next payday, removed; the old pay schedule can be cleared",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const plan = yield* Plan

        const added = yield* plan.addIncome(userId, {
          name: IncomeName.make("Employer"),
          cadence: { _tag: "SemiMonthly" },
          landing: "dayBefore",
          amounts: [{ from: day("2026-01-01"), amount: dollars(6700.36) }],
          startsOn: day("2026-01-01"),
          nextPay: day("2026-10-31")
        })

        const changed = yield* plan.changeIncome(
          userId,
          added.id,
          { name: IncomeName.make("Employer pay"), cadence: { _tag: "SemiMonthly" }, landing: "dayBefore" },
          dollars(7312.73),
          day("2026-10-24")
        )

        assert.deepStrictEqual(changed, {
          ...added,
          name: IncomeName.make("Employer pay"),
          amounts: [
            { from: day("2026-01-01"), amount: dollars(6700.36) },
            { from: day("2026-10-24"), amount: dollars(7312.73) }
          ]
        })
        assert.deepStrictEqual((yield* plan.saved(userId)).incomes, [changed])

        yield* plan.setSchedule(userId, {
          cadence: { _tag: "SemiMonthly" },
          landing: "dayBefore",
          amounts: [{ from: day("2026-01-01"), net: dollars(1) }]
        })
        yield* plan.clearSchedule(userId)
        assert.isTrue(Option.isNone((yield* plan.saved(userId)).schedule))

        yield* plan.removeIncome(userId, added.id)
        assert.lengthOf((yield* plan.saved(userId)).incomes, 0)

        const missing = {
          name: IncomeName.make("x"),
          cadence: { _tag: "SemiMonthly" as const },
          landing: "onTheDay" as const
        }

        const errors = yield* Effect.all([
          plan.changeIncome(userId, missingIncome, missing, dollars(1), day("2026-10-24")).pipe(Effect.flip),
          plan.removeIncome(userId, missingIncome).pipe(Effect.flip)
        ])

        assert.deepStrictEqual(
          errors.map((error) => error._tag),
          ["IncomeNotFound", "IncomeNotFound"]
        )
      }).pipe(Effect.provide(TestLayer))
  )

  it.effect(
    "an expense's details change in place: its id, amounts and start stay, and what is left out is cleared",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const plan = yield* Plan
        const added = yield* plan.addExpense(userId, { ...rent, endsOn: day("2027-12-31") })

        const changed = yield* plan.changeExpense(userId, added.id, {
          name: ExpenseName.make("Car"),
          kind: "debt",
          cadence: { _tag: "Biweekly", from: day("2026-10-30") },
          balance: { amount: dollars(12749), asOf: day("2026-10-23") }
        })

        assert.deepStrictEqual(changed, {
          id: added.id,
          name: ExpenseName.make("Car"),
          kind: "debt",
          cadence: { _tag: "Biweekly", from: day("2026-10-30") },
          amounts: added.amounts,
          startsOn: added.startsOn,
          balance: { amount: dollars(12749), asOf: day("2026-10-23") }
        })
        assert.deepStrictEqual((yield* plan.saved(userId)).expenses, [changed])
        assert.strictEqual(
          (yield* plan
            .changeExpense(userId, missingExpense, { name: rent.name, kind: rent.kind, cadence: rent.cadence })
            .pipe(Effect.flip))._tag,
          "ExpenseNotFound"
        )
      }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an expense's new amount applies from its date, it ends on a day, and it can be removed", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan
      const added = yield* plan.addExpense(userId, rent)

      const raised = yield* plan.changeExpenseAmount(userId, added.id, dollars(2900), day("2027-05-01"))
      const reset = yield* plan.changeExpenseAmount(userId, added.id, dollars(3000), day("2027-05-01"))
      const ended = yield* plan.endExpense(userId, added.id, day("2027-12-31"))

      assert.deepStrictEqual(
        raised.amounts.map((amount) => [amount.from, amount.amount]),
        [
          ["2026-01-01", dollars(1140)],
          ["2027-05-01", dollars(2900)]
        ]
      )
      assert.lengthOf(reset.amounts, 2)
      assert.strictEqual(ended.endsOn, "2027-12-31")
      assert.deepStrictEqual((yield* plan.saved(userId)).expenses, [ended])

      yield* plan.removeExpense(userId, added.id)
      assert.lengthOf((yield* plan.saved(userId)).expenses, 0)

      const errors = yield* Effect.all([
        plan.changeExpenseAmount(userId, missingExpense, dollars(1), day("2027-01-01")).pipe(Effect.flip),
        plan.endExpense(userId, missingExpense, day("2027-01-01")).pipe(Effect.flip),
        plan.removeExpense(userId, missingExpense).pipe(Effect.flip)
      ])

      assert.deepStrictEqual(
        errors.map((error) => error._tag),
        ["ExpenseNotFound", "ExpenseNotFound", "ExpenseNotFound"]
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a debt can have one pay-off wish: a second one is refused, whether added or changed into one", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan
      const car = yield* plan.addExpense(userId, { ...rent, kind: "debt", name: ExpenseName.make("Car") })
      const paysOffCar = { _tag: "PaysOff" as const, expenseId: car.id }

      const first = yield* plan.addWish(userId, {
        name: WishName.make("Pay off the loan"),
        cost: paysOffCar,
        after: []
      })

      const board = yield* plan.addWish(userId, fixed("Electric board", 5800))

      const refused = yield* Effect.flip(
        plan.addWish(userId, { name: WishName.make("Again"), cost: paysOffCar, after: [] })
      )

      const changed = yield* Effect.flip(plan.changeWish(userId, board.id, { cost: paysOffCar }))
      const same = yield* plan.changeWish(userId, first.id, { name: WishName.make("Car, gone"), cost: paysOffCar })

      assert.deepStrictEqual([refused._tag, changed._tag], ["PayoffTaken", "PayoffTaken"])
      assert.strictEqual(same.name, "Car, gone")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("wishes join at the end of the list, can be changed, reordered and closed", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan
      const Tablet = yield* plan.addWish(userId, fixed("Tablet", 1700))
      const rayBans = yield* plan.addWish(userId, fixed("Ray-Bans", 587))
      const board = yield* plan.addWish(userId, fixed("Electric board", 5800))

      assert.deepStrictEqual([Tablet.priority, rayBans.priority, board.priority], [1, 2, 3])

      const renamed = yield* plan.changeWish(userId, Tablet.id, { name: WishName.make("Tablet") })
      const ordered = yield* plan.reorderWishes(userId, [board.id, Tablet.id])

      assert.strictEqual(renamed.name, "Tablet")
      assert.deepStrictEqual(
        ordered.map((wish) => [wish.name, wish.priority]),
        [
          ["Electric board", 1],
          ["Tablet", 2],
          ["Ray-Bans", 3]
        ]
      )

      yield* plan.closeWish(userId, rayBans.id, day("2026-11-02"), "bought")
      assert.deepStrictEqual(
        (yield* plan.saved(userId)).wishes.map((wish) => wish.name),
        ["Electric board", "Tablet"]
      )

      const errors = yield* Effect.all([
        plan.changeWish(userId, missingWish, {}).pipe(Effect.flip),
        plan.closeWish(userId, rayBans.id, day("2026-11-02"), "dropped").pipe(Effect.flip)
      ])

      assert.deepStrictEqual(
        errors.map((error) => error._tag),
        ["WishNotFound", "WishNotFound"]
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("store failures and corrupted rows surface as defects", () =>
    Effect.gen(function* () {
      yield* atNow
      const plan = yield* Plan
      yield* plan.addExpense(userId, rent)
      yield* corruptStoreRows(userId, "plan_expenses")
      const outcome = yield* plan.saved(userId).pipe(Effect.exit)
      assert.isTrue(Exit.hasDies(outcome))

      yield* breakStoreTable(other, "plan_wishes")
      const savedDies = yield* dies(plan.saved(other))
      assert.isTrue(savedDies)
      const addDies = yield* dies(plan.addWish(other, fixed("x", 1)))
      assert.isTrue(addDies)
      const closeDies = yield* dies(plan.closeWish(other, missingWish, day("2026-11-01"), "dropped"))
      assert.isTrue(closeDies)

      const scheduleDies = yield* dies(
        plan.setSchedule(other, {
          cadence: { _tag: "SemiMonthly" },
          landing: "onTheDay",
          amounts: [{ from: day("2026-01-01"), net: dollars(1) }]
        })
      )

      assert.isFalse(scheduleDies)
    }).pipe(Effect.provide(TestLayer))
  )
})
