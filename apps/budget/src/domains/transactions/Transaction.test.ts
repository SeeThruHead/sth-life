import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Schema } from "effect"
import { dollars } from "../../kernel/Money.ts"
import {
  Memo,
  Payee,
  PayeeInput,
  PayeeNotFound,
  ReconcileMismatch,
  TransactionNotFound,
  PayeeExists,
  adjustmentFor,
  balancesOf,
  clearedBalance,
  clearedOf,
  needsCategory,
  newestFirst
} from "./Transaction.ts"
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

describe("payees and missing transactions", () => {
  it("a typed payee is trimmed and a blank one refused, and missing ones say so", () => {
    assert.deepStrictEqual(
      [clearedOf(true), clearedOf(false), clearedOf(undefined)],
      ["cleared", "uncleared", "uncleared"]
    )
    assert.strictEqual(Schema.decodeSync(PayeeInput)("  Costco "), "Costco")
    assert.throws(() => Schema.decodeSync(PayeeInput)("   "), "Name the payee")
    assert.strictEqual(
      new PayeeNotFound({ payeeId: PayeeId.make("01900000-0000-7000-8000-0000000000d1") }).message,
      "That payee doesn't exist"
    )
    assert.strictEqual(
      new TransactionNotFound({ transactionId: TransactionId.make("01900000-0000-7000-8000-0000000000d2") }).message,
      "That transaction doesn't exist"
    )
  })
})

describe("payee names", () => {
  it("a rename to another payee's name says which rule it broke", () => {
    assert.strictEqual(
      new PayeeExists({ payeeId: PayeeId.make("01900000-0000-7000-8000-0000000000d3") }).message,
      "Another payee already has that name"
    )
  })
})

describe("reconciling against the bank", () => {
  it("the cleared balance counts cleared and reconciled entries, and the adjustment is the bank's balance less it", () => {
    const cleared = clearedBalance([
      { amount: dollars(1000), cleared: "reconciled" },
      { amount: dollars(-45.5), cleared: "cleared" },
      { amount: dollars(-20), cleared: "uncleared" }
    ])

    assert.deepStrictEqual([cleared, adjustmentFor(cleared, dollars(950))], [dollars(954.5), dollars(-4.5)])
    assert.match(new ReconcileMismatch({ difference: dollars(-4.5) }).message, /reconcile with an adjustment/)
  })
})
