import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { freshStore, rows } from "../../../test/live.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "./Account.ts"
import { BudgetName, Currency, Position } from "./Budget.ts"
import { CategoryName, GroupName } from "./Category.ts"
import { events } from "./Events.ts"

const checking = AccountId.make("01900000-0000-7000-8000-a00000000001")
const visa = AccountId.make("01900000-0000-7000-8000-a00000000002")
const bills = CategoryGroupId.make("01900000-0000-7000-8000-b00000000001")
const fun = CategoryGroupId.make("01900000-0000-7000-8000-b00000000002")
const rent = CategoryId.make("01900000-0000-7000-8000-c00000000001")
const dining = CategoryId.make("01900000-0000-7000-8000-c00000000002")
const at = Position.make

describe("configuration events", () => {
  it.effect("a budget is created once and renamed after", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        events.budgetCreated({
          name: BudgetName.make("Home"),
          currency: Currency.make("CAD"),
          firstMonth: Month.make("2026-02")
        }),
        events.budgetCreated({
          name: BudgetName.make("Again"),
          currency: Currency.make("USD"),
          firstMonth: Month.make("2026-03")
        }),
        events.budgetRenamed({ name: BudgetName.make("Household") })
      )
      const before = rows(store, "SELECT name, currency, first_month, entered_cleared FROM configuration_budget")
      store.commit(events.enteredClearedSet({ cleared: false }))

      assert.deepStrictEqual(before, [
        { name: "Household", currency: "CAD", first_month: "2026-02", entered_cleared: 1 }
      ])
      assert.deepStrictEqual(rows(store, "SELECT entered_cleared FROM configuration_budget"), [{ entered_cleared: 0 }])
    })
  )

  it.effect("accounts open once, then are renamed, noted, closed, reopened and moved", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        events.accountOpened({
          id: checking,
          name: AccountName.make("Chequing"),
          kind: "checking",
          onBudget: true,
          position: at(1)
        }),
        events.accountOpened({
          id: checking,
          name: AccountName.make("Retry"),
          kind: "cash",
          onBudget: false,
          position: at(9)
        }),
        events.accountOpened({
          id: visa,
          name: AccountName.make("Visa"),
          kind: "credit_card",
          onBudget: true,
          position: at(2)
        }),
        events.accountRenamed({ id: checking, name: AccountName.make("Main Chequing") }),
        events.accountNoted({ id: visa, note: "Pay in full" }),
        events.accountClosed({ id: visa }),
        events.accountClosed({ id: checking }),
        events.accountReopened({ id: checking }),
        events.accountMoved({ id: visa, position: at(0.5) })
      )

      assert.deepStrictEqual(
        rows(store, "SELECT name, kind, on_budget, closed, note FROM configuration_accounts ORDER BY position"),
        [
          { name: "Visa", kind: "credit_card", on_budget: 1, closed: 1, note: "Pay in full" },
          { name: "Main Chequing", kind: "checking", on_budget: 1, closed: 0, note: "" }
        ]
      )
    })
  )

  it.effect(
    "groups and categories are added, renamed, noted, hidden, shown, moved and given targets, which snooze and wake",
    () =>
      Effect.gen(function* () {
        const store = yield* freshStore
        store.commit(
          events.groupAdded({ id: bills, name: GroupName.make("Bills"), position: at(1) }),
          events.groupAdded({ id: fun, name: GroupName.make("Fun"), position: at(2) }),
          events.groupAdded({ id: fun, name: GroupName.make("Retry"), position: at(9) }),
          events.groupRenamed({ id: bills, name: GroupName.make("Fixed Bills") }),
          events.groupHidden({ id: fun }),
          events.groupHidden({ id: bills }),
          events.groupShown({ id: bills }),
          events.groupMoved({ id: fun, position: at(0.5) }),
          events.categoryAdded({ id: rent, groupId: bills, name: CategoryName.make("Rent"), position: at(1) }),
          events.categoryAdded({ id: rent, groupId: fun, name: CategoryName.make("Retry"), position: at(9) }),
          events.categoryAdded({ id: dining, groupId: bills, name: CategoryName.make("Dining"), position: at(2) }),
          events.categoryRenamed({ id: dining, name: CategoryName.make("Dining Out") }),
          events.categoryNoted({ id: rent, note: "Due on the 1st" }),
          events.categoryHidden({ id: dining }),
          events.categoryHidden({ id: rent }),
          events.categoryShown({ id: rent }),
          events.categoryMoved({ id: dining, groupId: fun, position: at(1) }),
          events.targetSet({ id: rent, target: { _tag: "Monthly", amount: dollars(1800), dueDay: 1, next: "refill" } }),
          events.targetSet({ id: dining, target: { _tag: "Custom", amount: dollars(150), behavior: "balance" } }),
          events.targetRemoved({ id: dining }),
          events.targetSnoozed({ id: dining, month: Month.make("2026-10") }),
          events.targetWoken({ id: dining }),
          events.targetSnoozed({ id: rent, month: Month.make("2026-11") })
        )

        assert.deepStrictEqual(rows(store, "SELECT name, hidden FROM configuration_groups ORDER BY position"), [
          { name: "Fun", hidden: 1 },
          { name: "Fixed Bills", hidden: 0 }
        ])
        assert.deepStrictEqual(
          rows(
            store,
            "SELECT name, group_id, hidden, note, target, snoozed FROM configuration_categories ORDER BY name"
          ),
          [
            { name: "Dining Out", group_id: fun, hidden: 1, note: "", target: null, snoozed: null },
            {
              name: "Rent",
              group_id: bills,
              hidden: 0,
              note: "Due on the 1st",
              target: '{"_tag":"Monthly","amount":1800000,"dueDay":1,"next":"refill"}',
              snoozed: "2026-11"
            }
          ]
        )
      })
  )

  it.effect("a group is deleted only once it has no categories left, even when the delete arrives first", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      store.commit(
        events.groupAdded({ id: bills, name: GroupName.make("Bills"), position: at(1) }),
        events.categoryAdded({ id: rent, groupId: bills, name: CategoryName.make("Rent"), position: at(1) }),
        events.groupDeleted({ id: bills })
      )
      assert.deepStrictEqual(rows(store, "SELECT name FROM configuration_groups"), [{ name: "Bills" }])

      store.commit(events.categoryDeleted({ id: rent, replacement: dining }), events.groupDeleted({ id: bills }))
      assert.deepStrictEqual(rows(store, "SELECT name FROM configuration_groups"), [])
      assert.deepStrictEqual(rows(store, "SELECT name, deleted FROM configuration_categories"), [
        { name: "Rent", deleted: 1 }
      ])
    })
  )
})
