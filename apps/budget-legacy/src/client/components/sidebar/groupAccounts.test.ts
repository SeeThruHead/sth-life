import { describe, it, expect } from "vitest"
import { groupAccounts, groupTotal } from "./groupAccounts"
import type { AccountView } from "../../types"

const makeAccount = (overrides: Partial<AccountView> = {}): AccountView => ({
  id: "acc-1",
  name: "Test Account",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 1000,
  clearedBalance: 900,
  unclearedBalance: 100,
  ...overrides
})

describe("groupAccounts", () => {
  it("places open accounts into the cash group", () => {
    const accounts = [
      makeAccount({ id: "1", name: "Checking", closed: false }),
      makeAccount({ id: "2", name: "Savings", closed: false })
    ]

    const result = groupAccounts(accounts)
    expect(result.cash).toHaveLength(2)
    expect(result.cash[0]!.name).toBe("Checking")
    expect(result.cash[1]!.name).toBe("Savings")
  })

  it("places closed accounts into the closed group", () => {
    const accounts = [makeAccount({ id: "1", name: "Old Account", closed: true })]
    const result = groupAccounts(accounts)
    expect(result.closed).toHaveLength(1)
    expect(result.closed[0]!.name).toBe("Old Account")
    expect(result.cash).toHaveLength(0)
  })

  it("separates open and closed accounts correctly", () => {
    const accounts = [
      makeAccount({ id: "1", name: "Open One", closed: false }),
      makeAccount({ id: "2", name: "Closed One", closed: true }),
      makeAccount({ id: "3", name: "Open Two", closed: false }),
      makeAccount({ id: "4", name: "Closed Two", closed: true })
    ]

    const result = groupAccounts(accounts)
    expect(result.cash).toHaveLength(2)
    expect(result.closed).toHaveLength(2)
    expect(result.tracking).toHaveLength(0)
  })

  it("returns empty arrays when given no accounts", () => {
    const result = groupAccounts([])
    expect(result.cash).toHaveLength(0)
    expect(result.tracking).toHaveLength(0)
    expect(result.closed).toHaveLength(0)
  })

  it("always returns an empty tracking array", () => {
    const accounts = [makeAccount({ id: "1", closed: false }), makeAccount({ id: "2", closed: true })]
    const result = groupAccounts(accounts)
    expect(result.tracking).toHaveLength(0)
  })
})

describe("groupTotal", () => {
  it("sums the balances of the given accounts", () => {
    const accounts = [makeAccount({ balance: 1000 }), makeAccount({ balance: 2500 }), makeAccount({ balance: 500 })]
    expect(groupTotal(accounts)).toBe(4000)
  })

  it("handles negative balances", () => {
    const accounts = [makeAccount({ balance: 1000 }), makeAccount({ balance: -250 })]
    expect(groupTotal(accounts)).toBe(750)
  })

  it("returns 0 for an empty array", () => {
    expect(groupTotal([])).toBe(0)
  })

  it("returns the single balance for one account", () => {
    expect(groupTotal([makeAccount({ balance: 42.5 })])).toBe(42.5)
  })
})
