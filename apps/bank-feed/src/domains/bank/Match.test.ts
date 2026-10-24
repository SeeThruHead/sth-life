import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { Amount } from "./BankTransaction.ts"
import type { BankTransaction } from "./BankTransaction.ts"
import { match } from "./Match.ts"
import type { LedgerEntry } from "./Match.ts"

const bank = (date: string, description: string, dollars: number): BankTransaction => ({
  date: Day.make(date),
  description,
  kind: null,
  amount: Amount.make(Math.round(dollars * 100)),
  balance: null,
  pending: false
})

const entry = (id: string, date: string, payee: string, dollars: number): LedgerEntry => ({
  id,
  date: Day.make(date),
  payee,
  amount: Amount.make(Math.round(dollars * 100))
})

const tags = (outcomes: ReturnType<typeof match>) =>
  outcomes.map((outcome) => {
    if (outcome._tag === "Matched") return ["Matched", outcome.bank.description, outcome.entry.id]

    if (outcome._tag === "Split")
      return ["Split", outcome.bank.map((each) => each.description).join("+"), outcome.entry.id]

    if (outcome._tag === "CashWithFee") return ["CashWithFee", outcome.bank.description, outcome.entry.id, outcome.fee]

    if (outcome._tag === "BankOnly") return ["BankOnly", outcome.bank.description]

    return ["LedgerOnly", outcome.entry.id]
  })

describe("matching bank transactions to the ledger", () => {
  it("pairs the same amount a few days apart, choosing the closest day and then the same merchant", () => {
    const outcomes = match(
      [
        bank("2026-10-03", "Cafe A", -4.5),
        bank("2026-10-05", "Corner Cafe", -4.5),
        bank("2026-10-05", "Book Shop", -20)
      ],
      [
        entry("e1", "2026-10-05", "Corner Cafe", -4.5),
        entry("e2", "2026-10-02", "Cafe", -4.5),
        entry("e4", "2026-10-05", "Gas Station", -20),
        entry("e3", "2026-10-05", "Books", -20)
      ]
    )

    expect(tags(outcomes)).toEqual([
      ["Matched", "Cafe A", "e2"],
      ["Matched", "Corner Cafe", "e1"],
      ["Matched", "Book Shop", "e3"],
      ["LedgerOnly", "e4"]
    ])
  })

  it("doesn't pair amounts more than four days apart", () => {
    expect(tags(match([bank("2026-10-01", "Cafe", -4.5)], [entry("e1", "2026-10-06", "Cafe", -4.5)]))).toEqual([
      ["BankOnly", "Cafe"],
      ["LedgerOnly", "e1"]
    ])
  })

  it("sees one entry that covers several charges, like an order the shop billed in parts", () => {
    const outcomes = match(
      [
        bank("2026-10-21", "Amazon.ca", -42.5),
        bank("2026-10-23", "Amzn Mktp Ca", -79.99),
        bank("2026-10-23", "Amzn Mktp Ca", -27.51),
        bank("2026-10-23", "Amzn Mktp Ca", -18.25)
      ],
      [entry("e1", "2026-10-21", "Amazon", -150)]
    )

    expect(tags(outcomes)).toEqual([
      ["Split", "Amazon.ca+Amzn Mktp Ca+Amzn Mktp Ca", "e1"],
      ["BankOnly", "Amzn Mktp Ca"]
    ])
  })

  it("sees a cash withdrawal entered without the ATM fee", () => {
    const outcomes = match(
      [bank("2026-09-07", "ATM Withdrawal", -63), bank("2026-09-26", "Corner Store On", -52.75)],
      [entry("e1", "2026-09-07", "atm", -60), entry("e2", "2026-09-26", "atm", -40)]
    )

    expect(tags(outcomes)).toEqual([
      ["CashWithFee", "ATM Withdrawal", "e1", -300],
      ["BankOnly", "Corner Store On"],
      ["LedgerOnly", "e2"]
    ])
  })

  it("leaves what it can't explain on each side", () => {
    expect(tags(match([bank("2026-10-15", "Opencode", -27.3)], [entry("e1", "2026-10-15", "apple", -9.99)]))).toEqual([
      ["BankOnly", "Opencode"],
      ["LedgerOnly", "e1"]
    ])
  })
})
