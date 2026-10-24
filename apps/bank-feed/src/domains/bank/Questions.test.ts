import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { Amount } from "./BankTransaction.ts"
import type { BankTransaction } from "./BankTransaction.ts"
import type { LedgerEntry, Outcome } from "./Match.ts"
import { mistakeBetween, withQuestions } from "./Questions.ts"

const cents = (dollars: number) => Amount.make(Math.round(dollars * 100))

const bankOnly = (date: string, description: string, dollars: number): Outcome => ({
  _tag: "BankOnly",
  bank: { date: Day.make(date), description, kind: null, amount: cents(dollars), balance: null, pending: false }
})

const ledgerOnly = (id: string, date: string, payee: string, dollars: number): Outcome => ({
  _tag: "LedgerOnly",
  entry: { id, date: Day.make(date), payee, amount: cents(dollars) }
})

const described = (outcome: Outcome) => {
  if (outcome._tag === "Question") return ["Question", outcome.bank.description, outcome.entry.id, outcome.mistake]

  if (outcome._tag === "BankOnly") return ["BankOnly", outcome.bank.description]

  if (outcome._tag === "LedgerOnly") return ["LedgerOnly", outcome.entry.id]

  return [outcome._tag]
}

describe("spotting typos", () => {
  it.each([
    [45.67, 45.76, "swapped digits"],
    [38.25, 38.75, "one digit"],
    [12, 1.2, "decimal point"],
    [105, 15, "dropped or extra digit"],
    [7.5, 72.5, "dropped or extra digit"],
    [19.99, 21.49, "small change"],
    [64.1, 65.85, "small change"],
    [300, 200, "one digit"],
    [52.3, 61.8, null],
    [80, 8.5, null]
  ] as const)("$%s at the bank and $%s in the ledger: %s", (bank, ledger, mistake) => {
    expect(mistakeBetween(cents(-bank), cents(-ledger))).toBe(mistake)
  })
})

describe("asking about likely typos", () => {
  it("turns a bank-only and a ledger-only transaction into a question when one looks like a typo of the other", () => {
    const outcomes = withQuestions([
      { _tag: "Matched", bank: bankOnlyBank(), entry: entryOf() },
      bankOnly("2026-10-20", "Amzn Mktp Ca", -84.37),
      bankOnly("2026-10-15", "ACME INS/ASS.", -123.45),
      bankOnly("2026-10-15", "ACME INS/ASS.", -41.2),
      bankOnly("2026-10-23", "Gymlasamfit", -61.5),
      bankOnly("2026-10-15", "Opencode", -27.3),
      ledgerOnly("amazon", "2026-10-20", "Amazon", -84.73),
      ledgerOnly("acme-small", "2026-10-15", "Withdrawal To Acme Ins Ass", -40),
      ledgerOnly("acme-big", "2026-10-15", "Withdrawal To Acme Ins Ass", -128.45),
      ledgerOnly("gym", "2026-10-23", "Gymlasfit", -60),
      ledgerOnly("apple", "2026-10-15", "apple", -9.99)
    ])

    expect(outcomes.map(described)).toEqual([
      ["Matched"],
      ["Question", "Amzn Mktp Ca", "amazon", "swapped digits"],
      ["Question", "ACME INS/ASS.", "acme-big", "one digit"],
      ["Question", "ACME INS/ASS.", "acme-small", "small change"],
      ["Question", "Gymlasamfit", "gym", "small change"],
      ["BankOnly", "Opencode"],
      ["LedgerOnly", "apple"]
    ])
  })

  it("prefers a typo pattern over a small change, then the closest amount, when several entries could be the one", () => {
    const outcomes = withQuestions([
      bankOnly("2026-10-15", "Cafe", -5.4),
      ledgerOnly("swap", "2026-10-15", "Cafe", -4.5),
      ledgerOnly("digit", "2026-10-15", "Cafe", -5.9),
      ledgerOnly("small", "2026-10-15", "Cafe", -5.25)
    ])

    expect(outcomes.map(described)).toEqual([
      ["Question", "Cafe", "digit", "one digit"],
      ["LedgerOnly", "swap"],
      ["LedgerOnly", "small"]
    ])
  })

  it("needs the same merchant for a small change, and the dates within two days for any typo", () => {
    const outcomes = withQuestions([
      bankOnly("2026-10-15", "Opencode", -27.3),
      bankOnly("2026-10-10", "Cafe", -4.5),
      ledgerOnly("chatgpt", "2026-10-15", "ChatGPT", -28),
      ledgerOnly("cafe", "2026-10-15", "Cafe", -4.05)
    ])

    expect(outcomes.map(described)).toEqual([
      ["BankOnly", "Opencode"],
      ["BankOnly", "Cafe"],
      ["LedgerOnly", "chatgpt"],
      ["LedgerOnly", "cafe"]
    ])
  })
})

function bankOnlyBank(): BankTransaction {
  return {
    date: Day.make("2026-10-01"),
    description: "x",
    kind: null,
    amount: cents(-1),
    balance: null,
    pending: false
  }
}

function entryOf(): LedgerEntry {
  return { id: "x", date: Day.make("2026-10-01"), payee: "x", amount: cents(-1) }
}
