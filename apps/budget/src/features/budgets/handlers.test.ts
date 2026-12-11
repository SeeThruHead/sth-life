import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer, Option } from "effect"
import { SqlClient } from "effect/sql"
import { ownStore, StoreId } from "@sth-life/kernel/Ids.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { BudgetId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { dollars } from "../../kernel/Money.ts"
import { accessOf, Budgets } from "../../domains/budgets/Budgets.ts"
import { firstBudget } from "../../domains/budgets/List.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName, Currency } from "../../domains/configuration/Budget.ts"
import { Configuration as ConfigurationService } from "../../domains/configuration/Configuration.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Budget from "./handlers.ts"

const missing = BudgetId.make("01900000-0000-7000-8000-0000000000dd")

const named = (budgets: ReadonlyArray<{ readonly name: string | null }>) => budgets.map((budget) => budget.name)

describe("budget actions", () => {
  it.effect(
    "a person starts with one budget, adds one called New budget and a named one, and switches between them",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        const first = firstBudget(actor.userId)

        const budgetList = yield* Budget.listBudgets.run({}).pipe(run)
        assert.deepStrictEqual(budgetList, {
          open: first,
          budgets: [{ id: first, name: null }]
        })
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const empty = yield* Budget.newBudget.run({}).pipe(run)
        const emptyRead = yield* Configuration.getBudget.run({}).pipe(run)
        const side = yield* Budget.newBudget.run({ name: BudgetName.make("Side") }).pipe(run)
        const sideRead = yield* Configuration.getBudget.run({}).pipe(run)
        const listed = yield* Budget.listBudgets.run({}).pipe(run)
        const unnamed = yield* Budget.listBudgets.run({ names: false }).pipe(run)

        yield* Budget.openBudget.run({ budgetId: first }).pipe(run)
        const home = yield* Configuration.getBudget.run({}).pipe(run)
        const refused = yield* Budget.openBudget.run({ budgetId: missing }).pipe(run, Effect.flip)

        assert.strictEqual(emptyRead.name, "New budget")
        assert.strictEqual(sideRead.name, "Side")
        assert.strictEqual(sideRead.firstMonth, Month.make("2026-10"))
        assert.deepStrictEqual(listed.open, side.budgetId)
        assert.deepStrictEqual(
          listed.budgets.map((budget) => budget.id),
          [first, empty.budgetId, side.budgetId]
        )
        assert.deepStrictEqual(named(listed.budgets), ["Home", "New budget", "Side"])
        assert.deepStrictEqual(named(unnamed.budgets), [null, null, null])
        assert.strictEqual(home.name, "Home")
        assert.strictEqual(refused._tag, "BudgetNotFound")
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("a fresh start keeps the groups and categories, hidden ones too, but no accounts or card payments", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const fromNothing = yield* Budget.copyBudget.run({ name: BudgetName.make("Again") }).pipe(run, Effect.flip)
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      yield* Configuration.openAccount
        .run({ name: AccountName.make("Visa"), kind: "credit_card", onBudget: true, balance: dollars(-100) })
        .pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)
      yield* Configuration.addCategory.run({ groupId: bills.id, name: CategoryName.make("Rent") }).pipe(run)

      const old = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Old gym") })
        .pipe(run)

      yield* Configuration.setCategoryHidden.run({ categoryId: old.id, hidden: true }).pipe(run)

      const fresh = yield* Budget.copyBudget.run({ name: BudgetName.make("Fresh") }).pipe(run)
      const copied = yield* Configuration.getBudget.run({ withHidden: true }).pipe(run)
      const listed = yield* Budget.listBudgets.run({}).pipe(run)
      yield* (yield* Budgets).add(actor.userId)

      const attic = {
        id: bills.id,
        name: GroupName.make("Attic"),
        hidden: true,
        categories: [{ id: old.id, name: CategoryName.make("Boxes"), hidden: false }]
      }

      const hiddenGroup = yield* (yield* ConfigurationService).startFrom(
        actor.userId,
        { name: BudgetName.make("Attic"), currency: Currency.make("CAD"), firstMonth: Month.make("2026-10") },
        [attic]
      )

      assert.strictEqual(listed.open, fresh.budgetId)
      assert.strictEqual(copied.name, "Fresh")
      assert.deepStrictEqual(copied.accounts, [])
      assert.deepStrictEqual(
        copied.groups.map((group) => [
          group.name,
          group.categories.map((category) => [category.name, category.hidden])
        ]),
        [
          [
            "Bills",
            [
              ["Rent", false],
              ["Old gym", true]
            ]
          ]
        ]
      )

      const again = yield* (yield* ConfigurationService)
        .startFrom(
          actor.userId,
          { name: BudgetName.make("Twice"), currency: Currency.make("CAD"), firstMonth: Month.make("2026-10") },
          []
        )
        .pipe(Effect.flip)

      assert.strictEqual(again._tag, "BudgetExists")
      assert.strictEqual(fromNothing._tag, "NoBudget")
      assert.deepStrictEqual(
        hiddenGroup.groups.map((group) => [
          group.name,
          group.hidden,
          group.categories.map((category) => category.name)
        ]),
        [["Attic", true, ["Boxes"]]]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("renaming the open budget, and deleting one opens another or leaves an empty one", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const first = firstBudget(actor.userId)

      const early = yield* Budget.renameBudget.run({ name: BudgetName.make("Nothing yet") }).pipe(run, Effect.flip)
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      yield* Budget.renameBudget.run({ name: BudgetName.make("Household") }).pipe(run)
      const renamed = yield* Configuration.getBudget.run({}).pipe(run)

      const side = yield* Budget.newBudget.run({ name: BudgetName.make("Side") }).pipe(run)
      const afterSide = yield* Budget.deleteBudget.run({ budgetId: side.budgetId }).pipe(run)
      yield* Budget.newBudget.run({ name: BudgetName.make("Other") }).pipe(run)
      const keptOpen = yield* Budget.deleteBudget.run({ budgetId: first }).pipe(run)
      const last = yield* Budget.deleteBudget.run({ budgetId: keptOpen.open }).pipe(run)
      const listed = yield* Budget.listBudgets.run({}).pipe(run)
      const gone = yield* Budget.deleteBudget.run({ budgetId: side.budgetId }).pipe(run, Effect.flip)

      assert.strictEqual(early._tag, "NoBudget")
      assert.strictEqual(renamed.name, "Household")
      assert.strictEqual(afterSide.open, first)
      assert.notStrictEqual(keptOpen.open, first)
      assert.deepStrictEqual(listed, {
        open: last.open,
        budgets: [{ id: last.open, name: BudgetName.make("New budget") }]
      })
      assert.strictEqual(gone._tag, "BudgetNotFound")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("deleting the first budget straight away leaves an empty one named New budget", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)

      const next = yield* Budget.deleteBudget.run({ budgetId: firstBudget(actor.userId) }).pipe(run)
      const listed = yield* Budget.listBudgets.run({}).pipe(run)

      assert.deepStrictEqual(listed, {
        open: next.open,
        budgets: [{ id: next.open, name: BudgetName.make("New budget") }]
      })
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("deleting the budget the YNAB copy writes into stops the copy, and deleting another keeps it", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const ynab = yield* Ynab
      const sql = yield* SqlClient.SqlClient
      const first = firstBudget(actor.userId)

      const side = yield* Budget.newBudget.run({ name: BudgetName.make("Side") }).pipe(run)
      yield* ynab.start(actor.userId, Month.make("2026-10"), side.budgetId)
      const other = yield* Budget.newBudget.run({}).pipe(run)
      yield* Budget.deleteBudget.run({ budgetId: other.budgetId }).pipe(run)
      const kept = yield* ynab.copy(actor.userId)
      yield* Budget.deleteBudget.run({ budgetId: side.budgetId }).pipe(run)
      const stopped = yield* ynab.copy(actor.userId)

      yield* ynab.start(actor.userId, Month.make("2026-10"), first)
      yield* sql`UPDATE ynab_copies SET budget_id = NULL`
      yield* Budget.deleteBudget.run({ budgetId: first }).pipe(run)
      const legacyStopped = yield* ynab.copy(actor.userId)

      assert.deepStrictEqual(
        Option.map(kept, (copy) => copy.budgetId),
        Option.some(side.budgetId)
      )
      assert.isTrue(Option.isNone(stopped))
      assert.isTrue(Option.isNone(legacyStopped))
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a person may sync each of their budgets' stores and nobody else's, and each budget knows its owner", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const budgets = yield* Budgets
      const access = accessOf(budgets)

      const side = yield* Budget.newBudget.run({}).pipe(run)
      const someoneElse = StoreId.make("01900000-0000-7000-8000-00000000e15e")

      assert.deepStrictEqual(
        [
          yield* access.owns(actor.userId, ownStore(actor.userId)),
          yield* access.owns(actor.userId, StoreId.make(side.budgetId)),
          yield* access.owns(actor.userId, someoneElse)
        ],
        [true, true, false]
      )
      const owner = yield* budgets.ownerOf(side.budgetId)
      assert.strictEqual(owner, actor.userId)

      const restarted = yield* Effect.service(Budgets).pipe(Effect.provide(Layer.fresh(Budgets.layer)))
      const current = yield* restarted.current(actor.userId)
      assert.strictEqual(current, side.budgetId)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a budgets table that can't be read is a defect", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      const sql = yield* SqlClient.SqlClient
      yield* sql`DROP TABLE budgets_list`

      const outcome = yield* Effect.exit(Budget.listBudgets.run({}).pipe(run))
      assert.isTrue(Exit.hasDies(outcome))
    }).pipe(Effect.provide(TestServices))
  )
})
