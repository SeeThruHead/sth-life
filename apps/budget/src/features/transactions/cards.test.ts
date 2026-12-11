import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { dollars } from "../../kernel/Money.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { readyToAssign, monthOf } from "../../domains/transactions/BudgetMonth.ts"
import { TransferAmount } from "../../domains/transactions/Ledger.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Money from "../money/handlers.ts"
import * as Transactions from "./handlers.ts"
import { budgetView } from "./overview.ts"

const day = Day.make

describe("credit cards", () => {
  it.effect(
    "a card gets its payment category, its debt isn't taken from Ready to Assign, spending moves money there and a payment spends it",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(2000) })
          .pipe(run)

        const visa = yield* Configuration.openAccount
          .run({ name: AccountName.make("Visa"), kind: "credit_card", onBudget: true, balance: dollars(-400) })
          .pipe(run)

        yield* Configuration.openAccount
          .run({ name: AccountName.make("Amex"), kind: "credit_card", onBudget: true })
          .pipe(run)
        const everyday = yield* Configuration.addGroup.run({ name: GroupName.make("Everyday") }).pipe(run)

        const groceries = yield* Configuration.addCategory
          .run({ groupId: everyday.id, name: CategoryName.make("Groceries") })
          .pipe(run)

        const view = () => budgetView(Option.none()).pipe(run, Effect.map(Option.getOrThrow))
        const opened = yield* view()
        const payments = opened.groups.find((group) => group.name === "Credit Card Payments")
        const visaPayment = payments?.categories.find((category) => category.name === "Visa")
        assert.deepStrictEqual(
          [opened.groups.map((group) => group.name), payments?.categories.map((category) => category.name)],
          [
            ["Credit Card Payments", "Everyday"],
            ["Visa", "Amex"]
          ]
        )
        assert.strictEqual(readyToAssign(opened.month), dollars(2000))

        if (visaPayment === undefined) return yield* Effect.die("no Visa payment category")

        yield* Money.assignMoney
          .run({ categoryId: groceries.id, month: opened.month.month, amount: dollars(500) })
          .pipe(run)
        yield* Transactions.recordTransaction
          .run({
            accountId: visa.id,
            date: day("2026-10-20"),
            amount: dollars(-120),
            placement: { _tag: "Category", categoryId: groceries.id }
          })
          .pipe(run)
        const spent = yield* view()
        yield* Transactions.recordTransfer
          .run({ from: chequing.id, to: visa.id, date: day("2026-10-21"), amount: TransferAmount.make(dollars(120)) })
          .pipe(run)
        const paid = yield* view()

        assert.deepStrictEqual(
          [monthOf(spent.month, groceries.id).available, monthOf(spent.month, visaPayment.id).available],
          [dollars(380), dollars(120)]
        )
        assert.deepStrictEqual(
          [monthOf(paid.month, visaPayment.id).available, readyToAssign(paid.month)],
          [dollars(0), dollars(1500)]
        )
      }).pipe(Effect.provide(TestServices))
  )
})
