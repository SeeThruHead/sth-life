import { assert, describe, expect, it } from "@effect/vitest"
import { Effect, Option, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { Memo, Payee } from "../../domains/transactions/Transaction.ts"
import { TransferAmount } from "../../domains/transactions/Ledger.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Money from "../money/handlers.ts"
import * as Transactions from "./handlers.ts"
import { budgetView } from "./overview.ts"
import { BudgetView } from "./View.ts"

const october = Month.make("2026-10")

describe("what a screen reads from the person's store", () => {
  it.effect("nothing before the budget exists", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)

      const view = yield* budgetView(Option.none()).pipe(run)
      assert.isTrue(Option.isNone(view))
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("the budget, its accounts, every group with notes and targets, a month, and the register", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)

      const savings = yield* Configuration.openAccount
        .run({ name: AccountName.make("Savings"), kind: "savings", onBudget: true })
        .pipe(run)

      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const groceries = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Groceries") })
        .pipe(run)

      const costco = yield* Transactions.addPayee.run({ name: Payee.make("Costco") }).pipe(run)
      yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: Day.make("2026-10-02"),
          amount: dollars(1000),
          placement: { _tag: "ReadyToAssign" }
        })
        .pipe(run)
      yield* Money.assignMoney.run({ categoryId: groceries.id, month: october, amount: dollars(300) }).pipe(run)
      yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: Day.make("2026-10-10"),
          amount: dollars(-80),
          payeeId: costco.id,
          memo: Memo.make("weekly shop"),
          placement: { _tag: "Category", categoryId: groceries.id }
        })
        .pipe(run)
      yield* Transactions.recordTransfer
        .run({
          from: chequing.id,
          to: savings.id,
          date: Day.make("2026-10-12"),
          amount: TransferAmount.make(dollars(100))
        })
        .pipe(run)

      const decemberView = yield* budgetView(Option.some(Month.make("2026-12"))).pipe(run)
      const later = Option.getOrThrow(decemberView)
      expect(later.month).toMatchObject({
        month: "2026-12",
        leftover: dollars(700),
        categories: [{ categoryId: groceries.id, assigned: dollars(0), activity: dollars(0), available: dollars(220) }],
        lastMonth: [{ categoryId: groceries.id, available: dollars(220) }]
      })
      const today = yield* budgetView(Option.none()).pipe(run)
      const octoberView = yield* budgetView(Option.some(october)).pipe(run)
      const shown = Option.getOrThrow(octoberView)

      expect(Schema.is(BudgetView)(shown)).toBe(true)
      expect(Option.map(today, (view) => [view.name, view.firstMonth, view.today, view.month.month])).toEqual(
        Option.some(["Home", "2026-10", "2026-10-24", "2026-10"])
      )
      expect(shown.accounts.map((account) => account.name)).toEqual(["Chequing", "Savings"])
      expect(shown.groups).toEqual([
        {
          id: bills.id,
          name: "Bills",
          hidden: false,
          categories: [{ id: groceries.id, name: "Groceries", hidden: false, note: "", target: null }]
        }
      ])
      expect(shown.month).toMatchObject({
        month: "2026-10",
        inflows: dollars(1000),
        categories: [
          { categoryId: groceries.id, assigned: dollars(300), activity: dollars(-80), available: dollars(220) }
        ],
        spending: [{ categoryId: groceries.id, payee: "Costco", amount: dollars(-80) }]
      })
      expect(shown.transactions.map((entry) => [entry.payee, entry.amount, entry.assignment._tag, entry.memo])).toEqual(
        [
          ["", dollars(1000), "ReadyToAssign", ""],
          ["Costco", dollars(-80), "Category", "weekly shop"],
          ["", dollars(-100), "Transfer", ""],
          ["", dollars(100), "Transfer", ""]
        ]
      )
    }).pipe(Effect.provide(TestServices))
  )
})
