import { assert, describe, expect, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName, Currency } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { dollars } from "../../kernel/Money.ts"
import { Transactions as TransactionsService } from "../../domains/transactions/Transactions.ts"
import * as Configuration from "./handlers.ts"
import { budgetView } from "../transactions/overview.ts"

const missingGroup = CategoryGroupId.make("01900000-0000-7000-8000-0000000000aa")
const missingCategory = CategoryId.make("01900000-0000-7000-8000-0000000000bb")

describe("configuration actions", () => {
  it.effect(
    "an agent starts the budget, opens accounts, adds groups and categories, renames one and reads it back",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)

        const before = yield* Configuration.getBudget.run({}).pipe(run, Effect.flip)

        const early = yield* Effect.all([
          Configuration.openAccount
            .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
            .pipe(run, Effect.flip),
          Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run, Effect.flip),
          Configuration.addCategory
            .run({ groupId: missingGroup, name: CategoryName.make("Rent") })
            .pipe(run, Effect.flip)
        ])

        assert.deepStrictEqual(
          [before._tag, ...early.map((error) => error._tag)],
          ["NoBudget", "NoBudget", "NoBudget", "NoBudget"]
        )

        const created = yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
        assert.deepStrictEqual(created, {
          name: BudgetName.make("Home"),
          currency: Currency.make("CAD"),
          firstMonth: Month.make("2026-10"),
          enteredCleared: true,
          accounts: [],
          groups: []
        })

        const again = yield* Configuration.createBudget
          .run({ name: BudgetName.make("Other"), currency: Currency.make("USD"), firstMonth: Month.make("2026-01") })
          .pipe(run, Effect.flip)

        assert.strictEqual(again._tag, "BudgetExists")

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
          .pipe(run)

        const rrsp = yield* Configuration.openAccount
          .run({ name: AccountName.make("RRSP"), kind: "other", onBudget: false })
          .pipe(run)

        const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)
        const fun = yield* Configuration.addGroup.run({ name: GroupName.make("Fun") }).pipe(run)

        const rent = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Rent") })
          .pipe(run)

        yield* Configuration.addCategory.run({ groupId: bills.id, name: CategoryName.make("Hydro") }).pipe(run)
        yield* Configuration.addCategory.run({ groupId: fun.id, name: CategoryName.make("Games") }).pipe(run)

        const renamed = yield* Configuration.renameCategory
          .run({ categoryId: rent.id, name: CategoryName.make("Rent and insurance") })
          .pipe(run)

        assert.deepStrictEqual(renamed, { id: rent.id, name: "Rent and insurance", hidden: false })
        const monthly = { _tag: "Monthly", amount: dollars(1200), dueDay: 1, next: "set_aside" } as const
        yield* Configuration.setTarget.run({ categoryId: rent.id, target: monthly }).pipe(run)
        const targetedView = yield* budgetView(Option.none()).pipe(run)
        const targeted = Option.getOrThrow(targetedView)
        yield* Configuration.snoozeTarget.run({ categoryId: rent.id, month: Month.make("2026-10") }).pipe(run)
        const snoozedView = yield* budgetView(Option.none()).pipe(run)
        const snoozed = Option.getOrThrow(snoozedView)
        yield* Configuration.snoozeTarget.run({ categoryId: rent.id, month: null }).pipe(run)
        const wokenView = yield* budgetView(Option.none()).pipe(run)
        const woken = Option.getOrThrow(wokenView)
        assert.deepStrictEqual(
          [snoozed, woken].map((setup) => {
            const found = setup.groups[0]?.categories.find((category) => category.id === rent.id)

            return [found?.target, found?.snoozed]
          }),
          [
            [monthly, Month.make("2026-10")],
            [monthly, undefined]
          ]
        )
        yield* Configuration.setTarget.run({ categoryId: rent.id, target: null }).pipe(run)
        const clearedView = yield* budgetView(Option.none()).pipe(run)
        const cleared = Option.getOrThrow(clearedView)
        assert.deepStrictEqual(
          [targeted, cleared].map(
            (setup) => setup.groups[0]?.categories.find((category) => category.id === rent.id)?.target
          ),
          [monthly, null]
        )
        const hidden = yield* Configuration.setCategoryHidden.run({ categoryId: rent.id, hidden: true }).pipe(run)
        const listed = yield* Configuration.getBudget.run({}).pipe(run)
        const shownAgain = yield* Configuration.setCategoryHidden.run({ categoryId: rent.id, hidden: false }).pipe(run)
        assert.deepStrictEqual(
          [hidden.hidden, listed.groups[0]?.categories.map((category) => category.name), shownAgain.hidden],
          [true, ["Hydro"], false]
        )

        const refused = yield* Effect.all([
          Configuration.addCategory
            .run({ groupId: missingGroup, name: CategoryName.make("Rent") })
            .pipe(run, Effect.flip),
          Configuration.renameCategory
            .run({ categoryId: missingCategory, name: CategoryName.make("Gone") })
            .pipe(run, Effect.flip),
          Configuration.setCategoryHidden.run({ categoryId: missingCategory, hidden: true }).pipe(run, Effect.flip),
          Configuration.setTarget.run({ categoryId: missingCategory, target: null }).pipe(run, Effect.flip),
          Configuration.snoozeTarget.run({ categoryId: missingCategory, month: null }).pipe(run, Effect.flip)
        ])

        assert.deepStrictEqual(
          refused.map((error) => error._tag),
          ["GroupNotFound", "CategoryNotFound", "CategoryNotFound", "CategoryNotFound", "CategoryNotFound"]
        )

        const budget = yield* Configuration.getBudget.run({ withHidden: true }).pipe(run)
        assert.deepStrictEqual(
          budget.accounts.map((account) => [account.id, account.name, account.onBudget]),
          [
            [chequing.id, "Chequing", true],
            [rrsp.id, "RRSP", false]
          ]
        )
        assert.deepStrictEqual(
          budget.groups.map((group) => [group.name, group.categories.map((category) => category.name)]),
          [
            ["Bills", ["Rent and insurance", "Hydro"]],
            ["Fun", ["Games"]]
          ]
        )
        const shown = yield* Configuration.getBudget.run({}).pipe(run)
        assert.deepStrictEqual(shown, budget)
      }).pipe(Effect.provide(TestServices))
  )
})

describe("opening an account with what it holds today", () => {
  const registerOf = Effect.fnUntraced(function* () {
    const transactions = yield* TransactionsService
    const actor = yield* Actor

    return yield* transactions.register(actor.userId)
  })

  it.effect(
    "records a cleared Starting Balance: to Ready to Assign on the budget, uncategorised when only tracked",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
        yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(1250) })
          .pipe(run)
        yield* Configuration.openAccount
          .run({ name: AccountName.make("RRSP"), kind: "other", onBudget: false, balance: dollars(9000) })
          .pipe(run)
        yield* Configuration.openAccount
          .run({ name: AccountName.make("Cash"), kind: "cash", onBudget: true, balance: dollars(0) })
          .pipe(run)

        expect(
          (yield* registerOf().pipe(run)).map((entry) => [
            entry.payee,
            entry.amount,
            entry.assignment._tag,
            entry.cleared,
            entry.date
          ])
        ).toEqual([
          ["Starting Balance", dollars(1250), "ReadyToAssign", "cleared", "2026-10-24"],
          ["Starting Balance", dollars(9000), "None", "cleared", "2026-10-24"]
        ])
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("dates the balance on the budget's first day when the budget starts later", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      yield* Configuration.createBudget
        .run({ name: BudgetName.make("Home"), firstMonth: Month.make("2026-11") })
        .pipe(run)
      yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(100) })
        .pipe(run)

      expect((yield* registerOf().pipe(run)).map((entry) => entry.date)).toEqual(["2026-11-01"])
    }).pipe(Effect.provide(TestServices))
  )
})

describe("closing an account", () => {
  it.effect(
    "an account at $0.00 closes and reopens; one holding money, a closed one and a missing one are refused",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(100) })
          .pipe(run)

        const savings = yield* Configuration.openAccount
          .run({ name: AccountName.make("Savings"), kind: "savings", onBudget: true })
          .pipe(run)

        const missing = AccountId.make("01900000-0000-7000-8000-0000000000cc")

        const closed = yield* Configuration.closeAccount.run({ accountId: savings.id }).pipe(run)

        const refused = yield* Effect.all([
          Configuration.closeAccount.run({ accountId: chequing.id }).pipe(run, Effect.flip),
          Configuration.closeAccount.run({ accountId: savings.id }).pipe(run, Effect.flip),
          Configuration.closeAccount.run({ accountId: missing }).pipe(run, Effect.flip),
          Configuration.reopenAccount.run({ accountId: missing }).pipe(run, Effect.flip)
        ])

        const open = yield* Configuration.getBudget.run({}).pipe(run)
        const reopened = yield* Configuration.reopenAccount.run({ accountId: savings.id }).pipe(run)
        const after = yield* Configuration.getBudget.run({}).pipe(run)

        assert.deepStrictEqual([closed.closed, reopened.closed], [true, false])
        assert.deepStrictEqual(
          refused.map((error) => error._tag),
          ["AccountNotEmpty", "AccountClosed", "AccountNotFound", "AccountNotFound"]
        )
        assert.deepStrictEqual(
          [open.accounts.map((account) => account.name), after.accounts.map((account) => account.name)],
          [["Chequing"], ["Chequing", "Savings"]]
        )
      }).pipe(Effect.provide(TestServices))
  )
})
