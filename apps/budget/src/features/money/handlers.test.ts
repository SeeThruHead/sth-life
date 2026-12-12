import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Stores } from "@sth-life/framework/Stores.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { MovedAmount } from "../../domains/transactions/Assigning.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Transactions from "../transactions/handlers.ts"
import * as Money from "./handlers.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

const october = Month.make("2026-10")
const missing = CategoryId.make("01900000-0000-7000-8000-0000000000cc")
const moved = (amount: number) => MovedAmount.make(dollars(amount))

const Assigned = Schema.Array(Schema.Struct({ category_id: Schema.String, amount: Schema.Int }))

const assignedIn = Effect.fnUntraced(function* (userId: UserId, month: Month) {
  const stores = yield* Stores
  const store = yield* stores.forStore(ownStore(userId))

  return yield* Schema.decodeUnknownEffect(Assigned)(
    store.query({
      query: "SELECT category_id, amount FROM transactions_assigned WHERE month = $month ORDER BY amount",
      bindValues: { month }
    })
  )
})

describe("money actions", () => {
  it.effect("an agent assigns money to a category and moves some between categories and Ready to Assign", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)

      const early = yield* Money.assignMoney
        .run({ categoryId: missing, month: october, amount: dollars(5) })
        .pipe(run, Effect.flip)

      assert.strictEqual(early._tag, "NoBudget")

      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const hydro = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Hydro") })
        .pipe(run)

      yield* Money.assignMoney.run({ categoryId: rent.id, month: october, amount: dollars(1800) }).pipe(run)
      yield* Money.moveMoney
        .run({
          month: october,
          from: { _tag: "Category", categoryId: rent.id },
          to: { _tag: "Category", categoryId: hydro.id },
          amount: moved(100)
        })
        .pipe(run)
      yield* Money.moveMoney
        .run({
          month: october,
          from: { _tag: "ReadyToAssign" },
          to: { _tag: "Category", categoryId: hydro.id },
          amount: moved(20)
        })
        .pipe(run)

      const assignments = yield* assignedIn(actor.userId, october)
      assert.deepStrictEqual(assignments, [
        { category_id: hydro.id, amount: dollars(120) },
        { category_id: rent.id, amount: dollars(1700) }
      ])

      const refused = yield* Effect.all([
        Money.assignMoney
          .run({ categoryId: rent.id, month: Month.make("2026-09"), amount: dollars(5) })
          .pipe(run, Effect.flip),
        Money.moveMoney
          .run({
            month: Month.make("2020-01"),
            from: { _tag: "ReadyToAssign" },
            to: { _tag: "Category", categoryId: rent.id },
            amount: moved(5)
          })
          .pipe(run, Effect.flip),
        Money.assignMoney.run({ categoryId: missing, month: october, amount: dollars(5) }).pipe(run, Effect.flip),
        Money.moveMoney
          .run({
            month: october,
            from: { _tag: "Category", categoryId: rent.id },
            to: { _tag: "Category", categoryId: missing },
            amount: moved(5)
          })
          .pipe(run, Effect.flip),
        Money.moveMoney
          .run({ month: october, from: { _tag: "ReadyToAssign" }, to: { _tag: "ReadyToAssign" }, amount: moved(5) })
          .pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        ["BeforeBudget", "BeforeBudget", "CategoryNotFound", "CategoryNotFound", "MoveToItself"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "an agent reads this month's budget: Ready to Assign and each shown category's assigned, spent and available",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)

        const early = yield* Money.getMonth.run({}).pipe(run, Effect.flip)

        assert.strictEqual(early._tag, "NoBudget")

        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(1000) })
          .pipe(run)

        const food = yield* Configuration.addGroup.run({ name: GroupName.make("Food") }).pipe(run)

        const eatingOut = yield* Configuration.addCategory
          .run({ groupId: food.id, name: CategoryName.make("Eating out") })
          .pipe(run)

        const snacks = yield* Configuration.addCategory
          .run({ groupId: food.id, name: CategoryName.make("Snacks") })
          .pipe(run)

        yield* Configuration.setCategoryHidden.run({ categoryId: snacks.id, hidden: true }).pipe(run)
        yield* Money.assignMoney.run({ categoryId: eatingOut.id, month: october, amount: dollars(300) }).pipe(run)
        yield* Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: Day.make("2026-10-05"),
            amount: dollars(-45),
            placement: { _tag: "Category", categoryId: eatingOut.id }
          })
          .pipe(run)

        const thisMonth = yield* Money.getMonth.run({}).pipe(run)
        const named = yield* Money.getMonth.run({ month: october }).pipe(run)

        assert.deepStrictEqual(thisMonth, {
          month: october,
          readyToAssign: dollars(700),
          groups: [
            {
              groupId: food.id,
              name: GroupName.make("Food"),
              categories: [
                {
                  categoryId: eatingOut.id,
                  name: CategoryName.make("Eating out"),
                  assigned: dollars(300),
                  activity: dollars(-45),
                  available: dollars(255)
                }
              ]
            }
          ]
        })
        assert.deepStrictEqual(named, thisMonth)

        const before = yield* Money.getMonth.run({ month: Month.make("2026-09") }).pipe(run, Effect.flip)

        assert.strictEqual(before._tag, "BeforeBudget")
      }).pipe(Effect.provide(TestServices))
  )
})
