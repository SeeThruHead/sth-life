import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import * as undo from "../../../test/undo.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "./Account.ts"
import { BudgetName, Currency, Position } from "./Budget.ts"
import { CategoryName, GroupName } from "./Category.ts"
import { events } from "./Events.ts"
import { reverse } from "./Reversal.ts"

const checking = AccountId.make("01900000-0000-7000-8000-a00000000001")
const visa = AccountId.make("01900000-0000-7000-8000-a00000000002")
const bills = CategoryGroupId.make("01900000-0000-7000-8000-b00000000001")
const fun = CategoryGroupId.make("01900000-0000-7000-8000-b00000000002")
const rent = CategoryId.make("01900000-0000-7000-8000-c00000000001")
const dining = CategoryId.make("01900000-0000-7000-8000-c00000000002")
const at = Position.make

const roundTrip = undo.roundTrip(reverse)
const nothingToUndo = undo.nothingToUndo(reverse)

const setUp = [
  events.budgetCreated({
    name: BudgetName.make("Home"),
    currency: Currency.make("CAD"),
    firstMonth: Month.make("2026-02")
  }),
  events.accountOpened({
    id: checking,
    name: AccountName.make("Chequing"),
    kind: "checking",
    onBudget: true,
    position: at(1)
  }),
  events.groupAdded({ id: bills, name: GroupName.make("Bills"), position: at(1) }),
  events.groupAdded({ id: fun, name: GroupName.make("Fun"), position: at(2) }),
  events.categoryAdded({ id: rent, groupId: bills, name: CategoryName.make("Rent"), position: at(1) }),
  events.targetSet({ id: rent, target: { _tag: "Monthly", amount: dollars(1800), dueDay: 1, next: "refill" } })
]

describe("undoing configuration events", () => {
  it.effect("the budget's earlier name comes back", () =>
    roundTrip(setUp, [events.budgetRenamed({ name: BudgetName.make("Household") })]).pipe(Effect.scoped)
  )

  it.effect("the earlier default for entered transactions comes back, cleared or not", () =>
    Effect.gen(function* () {
      yield* roundTrip(setUp, [events.enteredClearedSet({ cleared: false })])
      yield* roundTrip(
        [...setUp, events.enteredClearedSet({ cleared: false })],
        [events.enteredClearedSet({ cleared: true })]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("an opened account is removed again, and a removed one comes back closed and noted as it was", () =>
    Effect.gen(function* () {
      yield* roundTrip(setUp, [
        events.accountOpened({
          id: visa,
          name: AccountName.make("Visa"),
          kind: "credit_card",
          onBudget: true,
          position: at(2)
        })
      ])
      yield* roundTrip(
        [...setUp, events.accountClosed({ id: checking }), events.accountNoted({ id: checking, note: "old bank" })],
        [events.accountRemoved({ id: checking })]
      )
      yield* roundTrip(setUp, [events.accountRemoved({ id: checking })])
    }).pipe(Effect.scoped)
  )

  it.effect("an account's name, note, place and being closed go back", () =>
    Effect.gen(function* () {
      yield* roundTrip(setUp, [
        events.accountRenamed({ id: checking, name: AccountName.make("Everyday") }),
        events.accountNoted({ id: checking, note: "main" }),
        events.accountMoved({ id: checking, position: at(5) }),
        events.accountClosed({ id: checking })
      ])
      yield* roundTrip([...setUp, events.accountClosed({ id: checking })], [events.accountReopened({ id: checking })])
    }).pipe(Effect.scoped)
  )

  it.effect(
    "a group added is deleted again, a deleted empty one comes back hidden as it was, and its details go back",
    () =>
      Effect.gen(function* () {
        yield* roundTrip(setUp, [
          events.groupAdded({
            id: CategoryGroupId.make("01900000-0000-7000-8000-b00000000003"),
            name: GroupName.make("Saving"),
            position: at(3)
          })
        ])
        yield* roundTrip([...setUp, events.groupHidden({ id: fun })], [events.groupDeleted({ id: fun })])
        yield* roundTrip(setUp, [events.groupDeleted({ id: fun })])
        yield* roundTrip(setUp, [
          events.groupRenamed({ id: bills, name: GroupName.make("Fixed") }),
          events.groupMoved({ id: bills, position: at(9) }),
          events.groupHidden({ id: bills })
        ])
        yield* roundTrip([...setUp, events.groupHidden({ id: bills })], [events.groupShown({ id: bills })])
      }).pipe(Effect.scoped)
  )

  it.effect("a category added is deleted again, a deleted one is restored, and its details and target go back", () =>
    Effect.gen(function* () {
      yield* roundTrip(setUp, [
        events.categoryAdded({ id: dining, groupId: fun, name: CategoryName.make("Dining"), position: at(1) })
      ])
      yield* roundTrip(setUp, [events.categoryDeleted({ id: rent, replacement: rent })])
      yield* roundTrip(
        [...setUp, events.categoryDeleted({ id: rent, replacement: rent })],
        [events.categoryRestored({ id: rent })]
      )
      yield* roundTrip(setUp, [
        events.categoryRenamed({ id: rent, name: CategoryName.make("Housing") }),
        events.categoryNoted({ id: rent, note: "due on the 1st" }),
        events.categoryMoved({ id: rent, groupId: fun, position: at(4) }),
        events.categoryHidden({ id: rent })
      ])
      yield* roundTrip([...setUp, events.categoryHidden({ id: rent })], [events.categoryShown({ id: rent })])
      yield* roundTrip(setUp, [
        events.targetSet({ id: rent, target: { _tag: "Custom", amount: dollars(150), behavior: "balance" } })
      ])
      yield* roundTrip(setUp, [events.targetRemoved({ id: rent })])
      yield* roundTrip(
        [...setUp, events.targetRemoved({ id: rent })],
        [events.targetSet({ id: rent, target: { _tag: "Custom", amount: dollars(150), behavior: "balance" } })]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("a change that changed nothing leaves nothing to undo", () =>
    Effect.gen(function* () {
      yield* nothingToUndo(setUp, [
        events.budgetCreated({
          name: BudgetName.make("Again"),
          currency: Currency.make("USD"),
          firstMonth: Month.make("2026-03")
        })
      ])
      yield* nothingToUndo(setUp, [
        events.accountOpened({
          id: checking,
          name: AccountName.make("Again"),
          kind: "checking",
          onBudget: true,
          position: at(1)
        })
      ])
      yield* nothingToUndo(setUp, [events.accountReopened({ id: checking })])
      yield* nothingToUndo([...setUp, events.accountClosed({ id: checking })], [events.accountClosed({ id: checking })])
      yield* nothingToUndo(setUp, [events.groupAdded({ id: bills, name: GroupName.make("Again"), position: at(1) })])
      yield* nothingToUndo(setUp, [events.groupDeleted({ id: bills })])
      yield* nothingToUndo(setUp, [events.groupShown({ id: bills })])
      yield* nothingToUndo([...setUp, events.groupHidden({ id: bills })], [events.groupHidden({ id: bills })])
      yield* nothingToUndo(setUp, [
        events.categoryAdded({ id: rent, groupId: bills, name: CategoryName.make("Again"), position: at(1) })
      ])
      yield* nothingToUndo(setUp, [events.categoryRestored({ id: rent })])
      yield* nothingToUndo(
        [...setUp, events.categoryDeleted({ id: rent, replacement: rent })],
        [events.categoryDeleted({ id: rent, replacement: rent })]
      )
      yield* nothingToUndo(setUp, [events.categoryShown({ id: rent })])
      yield* nothingToUndo([...setUp, events.categoryHidden({ id: rent })], [events.categoryHidden({ id: rent })])
      yield* nothingToUndo(setUp, [events.accountRenamed({ id: visa, name: AccountName.make("Nobody") })])
    }).pipe(Effect.scoped)
  )

  it("an event that has no reversal here reverses to nothing", () => {
    assert.deepStrictEqual(
      reverse(() => [], { name: "v1.MoneyAssigned", args: {} }),
      []
    )
  })
})
