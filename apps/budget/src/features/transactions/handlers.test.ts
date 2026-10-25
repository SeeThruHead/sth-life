import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { AccountId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { Memo, Payee } from "../../domains/transactions/Transaction.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Transactions from "./handlers.ts"

const day = Day.make
const missingAccount = AccountId.make("01900000-0000-7000-8000-0000000000a1")
const missingPayee = PayeeId.make("01900000-0000-7000-8000-0000000000a2")
const missingTransaction = TransactionId.make("01900000-0000-7000-8000-0000000000a3")

describe("payee actions", () => {
  it.effect("an agent adds payees, gets the same one back for a near-duplicate name, renames one and searches", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)

      const costco = yield* Transactions.addPayee.run({ name: Payee.make("Costco") }).pipe(run)
      const again = yield* Transactions.addPayee.run({ name: Payee.make("COSTCO #1234") }).pipe(run)
      assert.deepStrictEqual(again, costco)
      const landlord = yield* Transactions.addPayee.run({ name: Payee.make("Landlord") }).pipe(run)
      const renamed = yield* Transactions.renamePayee
        .run({ payeeId: landlord.id, name: Payee.make("Apartment rent") })
        .pipe(run)
      assert.deepStrictEqual(renamed, { id: landlord.id, name: "Apartment rent" })

      assert.deepStrictEqual(
        (yield* Transactions.listPayees.run({}).pipe(run)).map((payee) => payee.name),
        ["Apartment rent", "Costco"]
      )
      assert.deepStrictEqual(
        (yield* Transactions.listPayees.run({ search: " cost " }).pipe(run)).map((payee) => payee.id),
        [costco.id]
      )
      const missing = yield* Transactions.renamePayee
        .run({ payeeId: missingPayee, name: Payee.make("Nobody") })
        .pipe(run, Effect.flip)
      assert.strictEqual(missing._tag, "PayeeNotFound")
    }).pipe(Effect.provide(TestServices))
  )
})

describe("transaction actions", () => {
  it.effect("an agent records spending, income and a split, lists them by account and date, and deletes one", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = asActor(yield* signedIn)

      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)
      const visa = yield* Configuration.openAccount
        .run({ name: AccountName.make("Visa"), kind: "credit_card", onBudget: true })
        .pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)
      const groceries = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Groceries") })
        .pipe(run)
      const home = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Home") })
        .pipe(run)
      const costco = yield* Transactions.addPayee.run({ name: Payee.make("Costco") }).pipe(run)

      const shop = yield* Transactions.recordTransaction
        .run({
          accountId: visa.id,
          date: day("2026-10-12"),
          amount: dollars(-150),
          placement: {
            _tag: "Split",
            lines: [
              { to: { _tag: "Category", categoryId: groceries.id }, amount: dollars(-100), memo: Memo.make("") },
              { to: { _tag: "Category", categoryId: home.id }, amount: dollars(-50), memo: Memo.make("towels") }
            ]
          },
          payeeId: costco.id,
          memo: Memo.make("weekly shop")
        })
        .pipe(run)
      assert.deepInclude(shop, {
        accountId: visa.id,
        payeeId: costco.id,
        amount: dollars(-150),
        memo: Memo.make("weekly shop"),
        flag: "none",
        cleared: "uncleared",
        approved: true,
        externalId: null
      })
      const pay = yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: day("2026-10-15"),
          amount: dollars(3000),
          placement: { _tag: "ReadyToAssign" },
          cleared: true
        })
        .pipe(run)
      assert.deepInclude(pay, { payeeId: null, memo: Memo.make(""), cleared: "cleared" })
      const coffee = yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: day("2026-10-20"),
          amount: dollars(-5),
          placement: { _tag: "Category", categoryId: groceries.id }
        })
        .pipe(run)

      assert.deepStrictEqual(
        (yield* Transactions.listTransactions.run({}).pipe(run)).map((entry) => entry.id),
        [shop.id, pay.id, coffee.id]
      )
      assert.deepStrictEqual(yield* Transactions.listTransactions.run({ accountId: visa.id }).pipe(run), [shop])
      assert.deepStrictEqual(
        (yield* Transactions.listTransactions
          .run({ accountId: chequing.id, from: day("2026-10-16"), through: day("2026-10-31") })
          .pipe(run)).map((entry) => entry.id),
        [coffee.id]
      )

      const refused = yield* Effect.all([
        Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-09-30"),
            amount: dollars(-5),
            placement: { _tag: "None" }
          })
          .pipe(run, Effect.flip),
        Transactions.recordTransaction
          .run({ accountId: missingAccount, date: day("2026-10-20"), amount: dollars(-5), placement: { _tag: "None" } })
          .pipe(run, Effect.flip),
        Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-10-20"),
            amount: dollars(-5),
            placement: { _tag: "None" },
            payeeId: missingPayee
          })
          .pipe(run, Effect.flip),
        Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-10-20"),
            amount: dollars(-5),
            placement: {
              _tag: "Split",
              lines: [{ to: { _tag: "Category", categoryId: groceries.id }, amount: dollars(-4), memo: Memo.make("") }]
            }
          })
          .pipe(run, Effect.flip),
        Transactions.deleteTransactions.run({ transactionIds: [coffee.id, missingTransaction] }).pipe(run, Effect.flip)
      ])
      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        ["BeforeBudget", "AccountNotFound", "PayeeNotFound", "SplitUnbalanced", "TransactionNotFound"]
      )

      yield* Transactions.deleteTransactions.run({ transactionIds: [coffee.id] }).pipe(run)
      assert.deepStrictEqual(
        (yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)).map((entry) => entry.id),
        [pay.id]
      )
    }).pipe(Effect.provide(TestServices))
  )
})
