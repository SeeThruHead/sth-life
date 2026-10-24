import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { describe, expect, it } from "@effect/vitest"
import { Amount } from "./BankTransaction.ts"
import type { BankTransaction } from "./BankTransaction.ts"
import { parseStatements } from "./Statement.ts"

const header = `"date","transaction","description","amount","balance","currency"`

const september = `${header}
"2026-09-01","INT","Interest earned","4.11","1004.11","CAD"
"2026-08-31","SPEND","Shop, ""Downtown""","-21.40","982.71","CAD"
"2026-09-14","AFT_IN","Direct deposit from ACME","1500.0","2482.71","CAD"
`

const october = `${header}
"2026-10-01","SPEND","Book Shop","-20.00","2462.71","CAD"
`

const follows = (before: BankTransaction | undefined, entry: BankTransaction): boolean => {
  if (before === undefined) return false

  if (before.balance === null) return false

  return entry.balance === before.balance + entry.amount
}

describe("monthly statement CSVs", () => {
  it("read each row in posting order, with the bank's type code as the kind, and chain from month to month", () => {
    const result = parseStatements([september, october])

    expect(result.problems).toEqual([])
    expect(result.transactions).toEqual([
      {
        date: "2026-09-01",
        description: "Interest earned",
        kind: "INT",
        amount: Amount.make(411),
        balance: Amount.make(100411),
        pending: false
      },
      {
        date: "2026-08-31",
        description: `Shop, "Downtown"`,
        kind: "SPEND",
        amount: Amount.make(-2140),
        balance: Amount.make(98271),
        pending: false
      },
      {
        date: "2026-09-14",
        description: "Direct deposit from ACME",
        kind: "AFT_IN",
        amount: Amount.make(150000),
        balance: Amount.make(248271),
        pending: false
      },
      {
        date: "2026-10-01",
        description: "Book Shop",
        kind: "SPEND",
        amount: Amount.make(-2000),
        balance: Amount.make(246271),
        pending: false
      }
    ])
  })

  it("say where the balance breaks, which happens when a month is missing", () => {
    const november = `${header}\n"2026-11-02","SPEND","Cafe","-5.00","100.00","CAD"\n`

    expect(parseStatements([september, november]).problems).toEqual([
      "Cafe on 2026-11-02 doesn't add up: $100.00 after -$5.00 means $105.00 before it, but the transaction before shows $2,482.71"
    ])
  })

  it("refuse a file with other columns, and point at rows they can't read", () => {
    expect(parseStatements(["date,amount\n2026-09-01,5.00"]).problems).toEqual([
      "This isn't a Wealthsimple statement CSV: its columns are date, amount"
    ])
    expect(
      parseStatements([
        `${header}\n"Sept 1","SPEND","Cafe","5.00","1.00","CAD"\n"2026-09-02","SPEND","Cafe","five","1.00","CAD"`
      ]).problems
    ).toEqual([
      `Row 2 can't be read: "Sept 1","SPEND","Cafe","5.00","1.00","CAD"`,
      `Row 3 can't be read: "2026-09-02","SPEND","Cafe","five","1.00","CAD"`
    ])
    expect(parseStatements(["\n"]).problems).toEqual(["That file is empty"])
  })

  it("a generated statement in the Wealthsimple format reads every row, and each balance follows from the one before", () => {
    const sample = readFileSync(new URL("../../../fixtures/ws-cash-2026-09.csv", import.meta.url), "utf8")
    const rows = sample.trim().split("\n").length - 1
    const result = parseStatements([sample])

    expect(result.problems).toEqual([])
    expect(result.transactions).toHaveLength(rows)
    const chained = result.transactions.slice(1).every((entry, at) => follows(result.transactions[at], entry))
    expect(chained).toBe(true)
  })

  it("the statement fixture is exactly what the sample statement generator makes", () => {
    const fixture = new URL("../../../fixtures/ws-cash-2026-09.csv", import.meta.url).pathname
    const tool = new URL("../../../tools/sample-statement.ts", import.meta.url).pathname
    const target = `${mkdtempSync(`${tmpdir()}/sample-statement-`)}/statement.csv`
    Bun.spawnSync(["bun", tool, target])

    expect(readFileSync(target, "utf8")).toBe(readFileSync(fixture, "utf8"))
  })
})
