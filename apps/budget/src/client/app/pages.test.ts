import { assert, describe, it } from "@effect/vitest"
import { AccountId } from "../../kernel/Ids.ts"
import { destinationOf, phoneTabs, tabOf } from "./pages.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-0000000000a1")

describe("the phone's tabs", () => {
  it("each tab opens its place, and every account page belongs to the Accounts tab", () => {
    assert.deepStrictEqual(
      phoneTabs.map((tab) => destinationOf(tab.value)),
      [{ _tag: "Budget" }, { _tag: "AccountList" }, { _tag: "Reports" }, { _tag: "Settings" }]
    )
    assert.deepStrictEqual(
      [
        { _tag: "Budget" as const },
        { _tag: "Account" as const, accountId: chequing },
        { _tag: "Settings" as const },
        { _tag: "Reports" as const }
      ].map(tabOf),
      ["budget", "accounts", "settings", "reports"]
    )
  })
})
