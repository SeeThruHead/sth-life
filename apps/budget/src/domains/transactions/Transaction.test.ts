import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Memo, Payee, balancesOf, needsCategory, newestFirst } from "./Transaction.ts"
import type { Cleared, Transaction } from "./Transaction.ts"

const checking = AccountId.make("01900000-0000-7000-8000-000000000001")
const savings = AccountId.make("01900000-0000-7000-8000-000000000002")

const transaction = (index: number, amount: number, cleared: Cleared, date = "2026-02-01"): Transaction => ({
  id: TransactionId.make(`01900000-0000-7000-8000-00000000010${index}`),
  accountId: index === 9 ? savings : checking,
  date: Day.make(date),
  payee: Payee.make("Loblaws"),
  assignment: { _tag: "Category", categoryId: CategoryId.make("01900000-0000-7000-8000-000000000201") },
  memo: Memo.make(""),
  amount: dollars(amount),
  cleared,
  flag: "none"
})

describe("Transaction", () => {
  it("an account's cleared, uncleared and working balances add up its own transactions", () => {
    const all = [
      transaction(1, 3500, "cleared"),
      transaction(2, -85.92, "reconciled"),
      transaction(3, -45, "uncleared"),
      transaction(9, 10000, "cleared")
    ]
    assert.deepStrictEqual(balancesOf(all, checking), {
      cleared: dollars(3414.08),
      uncleared: dollars(-45),
      working: dollars(3369.08)
    })
  })

  it("a transaction needs a category unless it has one or is a transfer", () => {
    const plain = transaction(1, -10, "cleared")
    assert.isFalse(needsCategory(plain))
    assert.isTrue(needsCategory({ ...plain, assignment: { _tag: "None" } }))
    assert.isFalse(needsCategory({ ...plain, assignment: { _tag: "Transfer", accountId: savings } }))
    assert.isFalse(needsCategory({ ...plain, assignment: { _tag: "ReadyToAssign" } }))
  })

  it("the register lists the newest first", () => {
    const sorted = newestFirst([transaction(1, 1, "cleared", "2026-01-05"), transaction(2, 1, "cleared", "2026-02-14")])
    assert.deepStrictEqual(
      sorted.map((entry) => entry.date),
      ["2026-02-14", "2026-01-05"]
    )
  })
})
