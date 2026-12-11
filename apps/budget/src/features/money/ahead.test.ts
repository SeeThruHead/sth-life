import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { MovedAmount } from "../../domains/transactions/Assigning.ts"
import { monthOf, readyToAssign } from "../../domains/transactions/BudgetMonth.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Transactions from "../transactions/handlers.ts"
import { budgetView } from "../transactions/overview.ts"
import * as Money from "./handlers.ts"

const october = Month.make("2026-10")
const november = Month.make("2026-11")

describe("budgeting ahead", () => {
  it.effect(
    "money assigned next month counts against this month's Ready to Assign, overspending now leaves both short, and covering it from next month's money evens it out",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(5000) })
          .pipe(run)

        const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

        const insurance = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Insurance") })
          .pipe(run)

        const takeout = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Takeout") })
          .pipe(run)

        const ready = (month: Month) =>
          budgetView(Option.some(month)).pipe(
            run,
            Effect.map((view) => readyToAssign(Option.getOrThrow(view).month))
          )

        const held = (month: Month) =>
          budgetView(Option.some(month)).pipe(
            run,
            Effect.map((view) => Option.getOrThrow(view).ahead)
          )

        yield* Money.assignMoney.run({ categoryId: insurance.id, month: november, amount: dollars(5000) }).pipe(run)
        const ahead = yield* Effect.all([ready(october), ready(november)])
        const heldBefore = yield* Effect.all([held(october), held(november)])
        yield* Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: Day.make("2026-10-20"),
            amount: dollars(-300),
            placement: { _tag: "Category", categoryId: takeout.id }
          })
          .pipe(run)
        const short = yield* Effect.all([ready(october), ready(november)])
        yield* Money.moveMoney
          .run({
            month: october,
            fromMonth: november,
            from: { _tag: "Category", categoryId: insurance.id },
            to: { _tag: "Category", categoryId: takeout.id },
            amount: MovedAmount.make(dollars(300))
          })
          .pipe(run)
        const covered = yield* Effect.all([ready(october), ready(november)])
        const heldAfter = yield* held(october)

        const monthView = (month: Month) =>
          budgetView(Option.some(month)).pipe(
            run,
            Effect.map((view) => Option.getOrThrow(view).month)
          )

        const after = yield* Effect.all({ october: monthView(october), november: monthView(november) })

        assert.deepStrictEqual(
          [ahead, short, covered],
          [
            [dollars(0), dollars(0)],
            [dollars(-300), dollars(-300)],
            [dollars(0), dollars(0)]
          ]
        )
        assert.deepStrictEqual(
          [monthOf(after.october, takeout.id).available, monthOf(after.november, insurance.id).available],
          [dollars(0), dollars(4700)]
        )
        assert.deepStrictEqual(
          [heldBefore, heldAfter],
          [
            [[{ month: november, categoryId: insurance.id, has: dollars(5000) }], []],
            [{ month: november, categoryId: insurance.id, has: dollars(4700) }]
          ]
        )
      }).pipe(Effect.provide(TestServices))
  )
})
