import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import {
  assignmentOf,
  categorized,
  duplicated,
  flagged,
  memoed,
  moved,
  reconciledIn,
  removed,
  saved,
  toggledCleared,
  withCleared
} from "./Register.ts"
import { Memo, Payee } from "./Transaction.ts"
import type { Transaction } from "./Transaction.ts"

const checking = AccountId.make("01900000-0000-7000-8000-000000000001")
const savings = AccountId.make("01900000-0000-7000-8000-000000000002")
const id = (index: number) => TransactionId.make(`01900000-0000-7000-8000-00000000010${index}`)

const transaction = (index: number): Transaction => ({
  id: id(index),
  accountId: checking,
  date: Day.make("2026-02-01"),
  payee: Payee.make(`Payee ${index}`),
  assignment: { _tag: "None" },
  memo: Memo.make(""),
  amount: dollars(-10 * index),
  cleared: "cleared",
  flag: "none"
})

const all = [transaction(1), transaction(2), transaction(3)]

describe("Register", () => {
  it("clearing toggles between uncleared and cleared, and a reconciled one becomes uncleared", () => {
    assert.strictEqual(toggledCleared("uncleared"), "cleared")
    assert.strictEqual(toggledCleared("cleared"), "uncleared")
    assert.strictEqual(toggledCleared("reconciled"), "uncleared")
  })

  it("each change applies to the chosen transactions only", () => {
    const ids = [id(1), id(3)]
    const category = CategoryId.make("01900000-0000-7000-8000-000000000201")
    assert.deepStrictEqual(
      withCleared(all, ids, "uncleared").map((entry) => entry.cleared),
      ["uncleared", "cleared", "uncleared"]
    )
    assert.deepStrictEqual(
      flagged(all, ids, "red").map((entry) => entry.flag),
      ["red", "none", "red"]
    )
    assert.deepStrictEqual(categorized(all, [id(2)], { _tag: "Category", categoryId: category })[1]?.assignment, {
      _tag: "Category",
      categoryId: category
    })
    assert.deepStrictEqual(
      memoed(all, ids, Memo.make("note")).map((entry) => entry.memo),
      ["note", "", "note"]
    )
    assert.deepStrictEqual(
      moved(all, ids, savings).map((entry) => entry.accountId),
      [savings, checking, savings]
    )
    assert.deepStrictEqual(
      removed(all, ids).map((entry) => entry.id),
      [id(2)]
    )
  })

  it("a duplicate is a fresh, uncleared copy, and saving replaces a transaction or adds a new one", () => {
    const copies = duplicated(all, [id(2)], (index) => id(7 + index))
    assert.deepStrictEqual(copies.at(-1), { ...transaction(2), id: id(7), cleared: "uncleared" })
    assert.strictEqual(saved(all, { ...transaction(2), memo: Memo.make("edited") })[1]?.memo, "edited")
    assert.strictEqual(saved(all, transaction(4)).length, 4)
  })
})

describe("how a stored entry reads in the register", () => {
  const groceries = CategoryId.make("01900000-0000-7000-8000-0000000000c1")

  it("a transfer names the other account, and a placement reads as what it is", () => {
    assert.deepStrictEqual(assignmentOf({ _tag: "None" }, savings), { _tag: "Transfer", accountId: savings })
    assert.deepStrictEqual(assignmentOf({ _tag: "Category", categoryId: groceries }, null), {
      _tag: "Category",
      categoryId: groceries
    })
    assert.deepStrictEqual(assignmentOf({ _tag: "ReadyToAssign" }, null), { _tag: "ReadyToAssign" })
  })

  it("a split shows each line's category, memo and amount; a line to Ready to Assign has no category", () => {
    const lines = [
      { to: { _tag: "Category" as const, categoryId: groceries }, amount: dollars(-100), memo: Memo.make("food") },
      { to: { _tag: "ReadyToAssign" as const }, amount: dollars(-50), memo: Memo.make("") }
    ]

    assert.deepStrictEqual(assignmentOf({ _tag: "Split", lines }, null), {
      _tag: "Split",
      lines: [
        { categoryId: groceries, memo: Memo.make("food"), amount: dollars(-100) },
        { categoryId: null, memo: Memo.make(""), amount: dollars(-50) }
      ]
    })
  })
})

describe("reconciling in the register", () => {
  it("only the account's cleared entries become reconciled", () => {
    const mixed = [
      transaction(1),
      { ...transaction(2), cleared: "uncleared" as const },
      { ...transaction(3), accountId: savings }
    ]

    assert.deepStrictEqual(
      reconciledIn(mixed, checking).map((entry) => entry.cleared),
      ["reconciled", "uncleared", "cleared"]
    )
  })
})
