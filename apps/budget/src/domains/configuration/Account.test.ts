import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { AccountId } from "../../kernel/Ids.ts"
import { AccountName, AccountNameInput, groupAccounts } from "./Account.ts"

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
})
