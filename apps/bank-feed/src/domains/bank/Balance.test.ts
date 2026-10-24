import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { Amount } from "./BankTransaction.ts"
import type { BankTransaction } from "./BankTransaction.ts"
import { explain } from "./Balance.ts"
import type { LedgerEntry, Outcome } from "./Match.ts"

const cents = (dollars: number) => Amount.make(Math.round(dollars * 100))

const bank = (dollars: number): BankTransaction => ({
  date: Day.make("2026-10-20"),
  description: "x",
  kind: null,
  amount: cents(dollars),
  balance: null,
  pending: false
})

const entry = (dollars: number): LedgerEntry => ({
  id: "x",
  date: Day.make("2026-10-20"),
  payee: "x",
  amount: cents(dollars)
})

const october: ReadonlyArray<Outcome> = [
  { _tag: "Matched", bank: bank(-10), entry: entry(-10) },
  { _tag: "BankOnly", bank: bank(-11.25) },
  { _tag: "BankOnly", bank: bank(-33.6) },
  { _tag: "BankOnly", bank: bank(-7.8) },
  { _tag: "BankOnly", bank: bank(-19.95) },
  { _tag: "LedgerOnly", entry: entry(-4.5) },
  { _tag: "LedgerOnly", entry: entry(-8.25) },
  { _tag: "Question", bank: bank(-45.67), entry: entry(-45.76), mistake: "swapped digits" },
  { _tag: "Question", bank: bank(-38.25), entry: entry(-38.75), mistake: "one digit" },
  { _tag: "Question", bank: bank(-21.49), entry: entry(-19.99), mistake: "small change" },
  { _tag: "Question", bank: bank(-65.85), entry: entry(-64.1), mistake: "small change" },
  { _tag: "Question", bank: bank(-123.45), entry: entry(-128.45), mistake: "one digit" },
  { _tag: "Question", bank: bank(-41.2), entry: entry(-40.0), mistake: "small change" },
  { _tag: "Question", bank: bank(-61.5), entry: entry(-60), mistake: "small change" },
  { _tag: "CashWithFee", bank: bank(-63), entry: entry(-60), fee: cents(-3) },
  { _tag: "Split", bank: [bank(-42.5), bank(-79.99)], entry: entry(-122.49) }
]

describe("explaining the difference between the bank and the ledger", () => {
  it("breaks it into charges never entered, entries the bank doesn't have, typos and fees, to the cent", () => {
    expect(explain(october, { bank: cents(2840.15 - 3), ledger: cents(2900.36) })).toEqual({
      difference: cents(-63.21),
      missing: cents(-72.6),
      extra: cents(-12.75),
      typos: cents(-0.36),
      fees: cents(-3),
      unexplained: cents(0),
      reconcilable: false
    })
  })

  it("can reconcile only when the balances agree and nothing is left to look at", () => {
    const clean: ReadonlyArray<Outcome> = [{ _tag: "Matched", bank: bank(-10), entry: entry(-10) }]

    expect(explain(clean, { bank: cents(100), ledger: cents(100) }).reconcilable).toBe(true)
    expect(explain(clean, { bank: cents(100), ledger: cents(90) })).toMatchObject({
      unexplained: cents(10),
      reconcilable: false
    })
  })
})
