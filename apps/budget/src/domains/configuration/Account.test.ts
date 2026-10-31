import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { AccountId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import {
  AccountClosed,
  AccountName,
  AccountNameInput,
  AccountNotFound,
  accountTypeFrom,
  accountTypes,
  groupAccounts,
  openedAs,
  AccountNotEmpty
} from "./Account.ts"

const account = (index: number, onBudget: boolean, closed: boolean) => ({
  id: AccountId.make(`01900000-0000-7000-8000-00000000000${index}`),
  name: AccountName.make(`A${index}`),
  kind: "checking" as const,
  onBudget,
  closed,
  note: ""
})

describe("Account", () => {
  it("an account name is trimmed and must be there", () => {
    assert.strictEqual(Schema.decodeSync(AccountNameInput)(" Main Checking "), "Main Checking")
    assert.throws(() => Schema.decodeSync(AccountNameInput)("  "), /Name the account/)
  })

  it("open budget accounts are cash, open off-budget ones are tracking, and closed ones go last", () => {
    const groups = groupAccounts([account(1, true, false), account(2, false, false), account(3, true, true)])
    assert.deepStrictEqual(
      [groups.cash, groups.tracking, groups.closed].map((group) => group.map((entry) => entry.name)),
      [["A1"], ["A2"], ["A3"]]
    )
  })

  it("a missing or closed account says so", () => {
    const accountId = AccountId.make("01900000-0000-7000-8000-000000000009")
    assert.strictEqual(new AccountNotFound({ accountId }).message, "That account doesn't exist")
    assert.strictEqual(new AccountClosed({ accountId }).message, "That account is closed; reopen it first")
  })
})

describe("opening an account by its type", () => {
  it("a tracking account sits off the budget, every other type on it as its own kind", () => {
    assert.deepStrictEqual(
      accountTypes.map(([type]) => openedAs(type)),
      [
        { kind: "checking", onBudget: true },
        { kind: "savings", onBudget: true },
        { kind: "cash", onBudget: true },
        { kind: "credit_card", onBudget: true },
        { kind: "other", onBudget: false }
      ]
    )
  })

  it("reads a chosen type, and anything unknown as checking", () => {
    assert.deepStrictEqual([accountTypeFrom("tracking"), accountTypeFrom("boat")], ["tracking", "checking"])
  })
})

describe("closing an account", () => {
  it("an account that still holds money says to bring it to $0.00 first", () => {
    const accountId = AccountId.make("01900000-0000-7000-8000-a00000000001")

    assert.strictEqual(
      new AccountNotEmpty({ accountId, balance: dollars(10) }).message,
      "That account still holds money; bring it to $0.00 before closing it"
    )
  })
})
