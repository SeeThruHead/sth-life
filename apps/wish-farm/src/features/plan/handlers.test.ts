import { assert, describe, it } from "@effect/vitest"
import { TreatShare, defaultAllocation } from "../../domains/plan/Allocation.ts"
import { Effect } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, at, signedIn, TestServices } from "../../../test/support.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { ExpenseName } from "../../domains/plan/Expense.ts"
import { DayOfMonth, IncomeName, LumpSumName } from "../../domains/plan/Income.ts"
import { WishName } from "../../domains/plan/Wish.ts"
import * as Plan from "./handlers.ts"

const day = Day.make

describe("plan actions", () => {
  it.effect("an agent sets up pay, cash, a debt and wishes, and the forecast shows the debt paid off", () =>
    Effect.gen(function* () {
      yield* at("2026-10-23T16:00:00Z")
      const user = yield* signedIn
      const run = asActor(user)

      yield* Plan.setPaySchedule
        .run({
          cadence: { _tag: "SemiMonthly" },
          landing: "dayBefore",
          amounts: [{ from: day("2026-01-01"), net: dollars(5000) }]
        })
        .pipe(run)
      const cash = yield* Plan.countCash.run({ cash: signedDollars(300), floor: dollars(100) }).pipe(run)

      const car = yield* Plan.addExpense
        .run({
          name: ExpenseName.make("Car"),
          kind: "debt",
          cadence: { _tag: "Biweekly", from: day("2026-10-30") },
          amount: dollars(229),
          balance: { amount: dollars(2000), asOf: day("2026-10-23") }
        })
        .pipe(run)

      const payoff = yield* Plan.addWish
        .run({ name: WishName.make("Pay off the loan"), cost: { _tag: "PaysOff", expenseId: car.id } })
        .pipe(run)

      const Tablet = yield* Plan.addWish
        .run({
          name: WishName.make("Tablet"),
          cost: { _tag: "Fixed", amount: dollars(1700) },
          deadline: day("2026-12-31")
        })
        .pipe(run)

      const bonus = yield* Plan.addLumpSum
        .run({ name: LumpSumName.make("Bonus"), amount: dollars(6777), day: day("2027-04-15") })
        .pipe(run)

      yield* Plan.addExpense
        .run({
          name: ExpenseName.make("Rent"),
          kind: "bill",
          cadence: { _tag: "Monthly", day: DayOfMonth.make(1) },
          amount: dollars(100)
        })
        .pipe(run)
      const forecast = yield* Plan.getForecast.run({ months: 6 }).pipe(run)
      const longer = yield* Plan.getForecast.run({}).pipe(run)

      assert.strictEqual(cash.countedOn, "2026-10-23")
      assert.strictEqual(car.startsOn, "2026-10-23")
      assert.deepStrictEqual(car.amounts, [{ from: day("2026-10-23"), amount: dollars(229) }])
      assert.deepStrictEqual([payoff.priority, Tablet.priority], [1, 2])
      assert.strictEqual(forecast.today, "2026-10-23")
      assert.strictEqual(forecast.until, "2027-04-23")
      assert.strictEqual(longer.until, "2029-10-23")
      assert.deepStrictEqual(
        forecast.funded.map((funded) => [funded.name, funded.day]),
        [
          ["Pay off the loan", "2026-10-30"],
          ["Tablet", "2026-10-30"]
        ]
      )
      assert.deepStrictEqual(forecast.ended, [{ expenseId: car.id, name: car.name, day: day("2026-10-30") }])
      assert.deepStrictEqual(forecast.missed, [])
      assert.deepStrictEqual(forecast.waiting, [])
      assert.isTrue(
        forecast.ledger.some((entry) =>
          entry.movements.some((movement) => movement._tag === "Income" && movement.label === "Bonus")
        )
      )

      const plan = yield* Plan.getPlan.run({}).pipe(run)
      assert.deepStrictEqual(plan.allocation, defaultAllocation)
      const greedier = { treatShare: TreatShare.make(70), borrowLimit: dollars(300) }
      const allocation = yield* Plan.setAllocation.run(greedier).pipe(run)
      assert.deepStrictEqual(allocation, greedier)
      assert.deepStrictEqual((yield* Plan.getPlan.run({}).pipe(run)).allocation, greedier)

      const savings = yield* Plan.addWish
        .run({ name: WishName.make("Savings"), cost: { _tag: "Fixed", amount: dollars(8000) }, kind: "saving" })
        .pipe(run)

      assert.strictEqual(savings.kind, "saving")
      assert.strictEqual((yield* Plan.changeWish.run({ wishId: savings.id, kind: "treat" }).pipe(run)).kind, "treat")
      assert.isUndefined(Tablet.kind)
      assert.strictEqual(plan.today, "2026-10-23")
      assert.deepStrictEqual(plan.lumpSums, [bonus])
      assert.deepStrictEqual(
        plan.wishes.map((wish) => wish.name),
        ["Pay off the loan", "Tablet"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("changing, ending, reordering, closing and removing", () =>
    Effect.gen(function* () {
      yield* at("2026-10-23T16:00:00Z")
      const user = yield* signedIn
      const run = asActor(user)

      const gym = yield* Plan.addExpense
        .run({
          name: ExpenseName.make("Gym"),
          kind: "bill",
          cadence: { _tag: "Monthly", day: DayOfMonth.make(15) },
          amount: dollars(329),
          startsOn: day("2026-01-01"),
          endsOn: day("2027-07-31")
        })
        .pipe(run)

      const gig = yield* Plan.addIncome
        .run({
          name: IncomeName.make("Gig"),
          cadence: { _tag: "Monthly", day: DayOfMonth.make(9) },
          amount: dollars(192.34)
        })
        .pipe(run)

      const tips = yield* Plan.addIncome
        .run({
          name: IncomeName.make("Tips"),
          cadence: { _tag: "Weekly", from: day("2026-10-30") },
          amount: dollars(600),
          estimate: true
        })
        .pipe(run)

      yield* Plan.removeIncome.run({ incomeId: tips.id }).pipe(run)

      const pay = yield* Plan.addIncome
        .run({
          name: IncomeName.make("Employer"),
          cadence: { _tag: "SemiMonthly" },
          landing: "dayBefore",
          amount: dollars(7312.73),
          startsOn: day("2026-10-16"),
          endsOn: day("2027-12-31"),
          replacesPaySchedule: true
        })
        .pipe(run)

      const raisedPay = yield* Plan.changeIncome
        .run({
          incomeId: pay.id,
          name: pay.name,
          cadence: pay.cadence,
          landing: "dayBefore",
          amount: dollars(7500),
          budgetId: "s-pay"
        })
        .pipe(run)

      yield* Plan.removeIncome.run({ incomeId: gig.id }).pipe(run)
      assert.deepStrictEqual(
        [gig.landing, gig.startsOn, pay.endsOn, raisedPay.amounts.map((each) => each.amount), raisedPay.budgetId],
        ["onTheDay", "2026-10-23", "2027-12-31", [dollars(7312.73), dollars(7500)], "s-pay"]
      )
      assert.deepStrictEqual([tips.estimate, gig.estimate], [true, undefined])
      const after = yield* Plan.getPlan.run({}).pipe(run)
      assert.deepStrictEqual([after.incomes.map((each) => each.name), after.schedule], [["Employer"], null])

      const renamed = yield* Plan.changeExpense
        .run({
          expenseId: gym.id,
          name: ExpenseName.make("Climbing gym"),
          kind: "bill",
          cadence: { _tag: "Biweekly", from: day("2026-10-30") },
          endsOn: day("2027-07-31"),
          budgetId: "s-gym"
        })
        .pipe(run)

      assert.deepStrictEqual(
        [renamed.name, renamed.cadence._tag, renamed.endsOn],
        ["Climbing gym", "Biweekly", "2027-07-31"]
      )

      const raised = yield* Plan.changeExpenseAmount
        .run({ expenseId: gym.id, amount: dollars(340), from: day("2027-01-01") })
        .pipe(run)

      const ended = yield* Plan.endExpense.run({ expenseId: gym.id }).pipe(run)
      const later = yield* Plan.endExpense.run({ expenseId: gym.id, on: day("2026-12-31") }).pipe(run)

      const first = yield* Plan.addWish
        .run({ name: WishName.make("A"), cost: { _tag: "Fixed", amount: dollars(1) } })
        .pipe(run)

      const second = yield* Plan.addWish
        .run({ name: WishName.make("B"), cost: { _tag: "Fixed", amount: dollars(1) }, after: [first.id] })
        .pipe(run)

      const changed = yield* Plan.changeWish.run({ wishId: second.id, name: WishName.make("Bee") }).pipe(run)
      const dated = yield* Plan.changeWish.run({ wishId: second.id, deadline: day("2027-01-31") }).pipe(run)
      const undated = yield* Plan.changeWish.run({ wishId: second.id, clearDeadline: true }).pipe(run)
      const later2027 = yield* Plan.changeWish.run({ wishId: second.id, startsOn: day("2027-01-01") }).pipe(run)
      const startsNow = yield* Plan.changeWish.run({ wishId: second.id, clearStartsOn: true }).pipe(run)

      const fhsa = yield* Plan.addWish
        .run({
          name: WishName.make("FHSA 2027"),
          cost: { _tag: "Fixed", amount: dollars(8000) },
          startsOn: day("2027-01-01")
        })
        .pipe(run)

      yield* Plan.closeWish.run({ wishId: fhsa.id, outcome: "dropped" }).pipe(run)
      const ordered = yield* Plan.reorderWishes.run({ order: [second.id] }).pipe(run)
      yield* Plan.closeWish.run({ wishId: first.id, outcome: "dropped" }).pipe(run)
      yield* Plan.closeWish.run({ wishId: second.id, outcome: "bought", on: day("2026-10-20") }).pipe(run)

      const lump = yield* Plan.addLumpSum
        .run({ name: LumpSumName.make("Refund"), amount: dollars(10), day: day("2027-03-01") })
        .pipe(run)

      yield* Plan.removeLumpSum.run({ lumpSumId: lump.id }).pipe(run)
      yield* Plan.removeExpense.run({ expenseId: gym.id }).pipe(run)
      const plan = yield* Plan.getPlan.run({}).pipe(run)

      assert.lengthOf(raised.amounts, 2)
      assert.strictEqual(dated.deadline, "2027-01-31")
      assert.notProperty(undated, "deadline")
      assert.notProperty(undated, "clearDeadline")
      assert.strictEqual(later2027.startsOn, "2027-01-01")
      assert.notProperty(startsNow, "startsOn")
      assert.notProperty(startsNow, "clearStartsOn")
      assert.strictEqual(fhsa.startsOn, "2027-01-01")
      assert.strictEqual(undated.name, "Bee")
      assert.strictEqual(ended.endsOn, "2026-10-23")
      assert.strictEqual(later.endsOn, "2026-12-31")
      assert.deepStrictEqual(second.after, [first.id])
      assert.strictEqual(changed.name, "Bee")
      assert.deepStrictEqual(
        ordered.map((wish) => wish.name),
        ["Bee", "A"]
      )
      assert.deepStrictEqual([plan.expenses, plan.wishes, plan.lumpSums], [[], [], []])
      assert.isNull(plan.schedule)
      assert.isNull(plan.cash)

      const errors = yield* Effect.all([
        Plan.removeExpense.run({ expenseId: gym.id }).pipe(run, Effect.flip),
        Plan.closeWish.run({ wishId: first.id, outcome: "bought" }).pipe(run, Effect.flip),
        Plan.removeLumpSum.run({ lumpSumId: lump.id }).pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        errors.map((error) => error._tag),
        ["ExpenseNotFound", "WishNotFound", "LumpSumNotFound"]
      )
    }).pipe(Effect.provide(TestServices))
  )
})
