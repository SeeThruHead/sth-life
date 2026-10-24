import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { Amount } from "./BankTransaction.ts"
import { parsePaste } from "./Paste.ts"

const today = Day.make("2026-10-24")

const page = `Skip to main
S
Activity
Pending
2 transactions
October interest
$8.51
Today

Corner Grocery Toronto
Purchase
Chequing • BANK CHEQUING
Pending
− $12.40 CAD
*$900.00
This balance isn’t final. It may change when pending transactions settle.
Yesterday

CITY HYDRO
Pre-authorized debit
Chequing • BANK CHEQUING
− $87.60 CAD
*$912.40
This balance isn’t final. It may change when pending transactions settle.

Transfer out
Chequing • BANK CHEQUING
− $1,000.00 CAD
*$1,000.00
October 22, 2026

ACME Payroll
Direct deposit
Chequing • BANK CHEQUING
$1,950.25 CAD
$2,000.00
Oct 21, 2026

Book Shop
Purchase
Chequing • BANK CHEQUING
− $49.75 CAD
$49.75
Filters
Clear all
Monthly Millionaire
$25k giveaway`

const shuffled = `Today
Corner Grocery Toronto
Pending
Purchase
Chequing • BANK CHEQUING
Badge
- $12.40
*$900.00
Yesterday
CITY HYDRO
− $87.60 CAD
$912.40`

const broken = `Today
Corner Grocery Toronto
Purchase
− $12.40 CAD
$900.00
Shop
Purchase
− $20.00 CAD
$950.00`

describe("pasting the activity page", () => {
  it("reads each transaction's day, name, kind, amount, balance and pending state, and ignores the rest of the page", () => {
    const result = parsePaste(page, today)

    expect(result.problems).toEqual([])
    expect(result.transactions).toEqual([
      {
        date: "2026-10-24",
        description: "Corner Grocery Toronto",
        kind: "Purchase",
        amount: Amount.make(-1240),
        balance: Amount.make(90000),
        pending: true
      },
      {
        date: "2026-10-23",
        description: "CITY HYDRO",
        kind: "Pre-authorized debit",
        amount: Amount.make(-8760),
        balance: Amount.make(91240),
        pending: false
      },
      {
        date: "2026-10-23",
        description: "Transfer out",
        kind: null,
        amount: Amount.make(-100000),
        balance: Amount.make(100000),
        pending: false
      },
      {
        date: "2026-10-22",
        description: "ACME Payroll",
        kind: "Direct deposit",
        amount: Amount.make(195025),
        balance: Amount.make(200000),
        pending: false
      },
      {
        date: "2026-10-21",
        description: "Book Shop",
        kind: "Purchase",
        amount: Amount.make(-4975),
        balance: Amount.make(4975),
        pending: false
      }
    ])
  })

  it("still reads a page whose lines moved around or gained labels", () => {
    const result = parsePaste(shuffled.replaceAll("\n", "\r\n"), today)

    expect(result.problems).toEqual([])
    expect(result.transactions.map((each) => [each.description, each.amount, each.pending])).toEqual([
      ["Corner Grocery Toronto", -1240, true],
      ["CITY HYDRO", -8760, false]
    ])
  })

  it("says which transaction doesn't add up when the running balance breaks, instead of guessing", () => {
    expect(parsePaste(broken, today).problems).toEqual([
      "Corner Grocery Toronto on 2026-10-24 doesn't add up: $900.00 after -$12.40 means $912.40 before it, but the next transaction shows $950.00"
    ])
  })

  it("keeps a transaction whose name or balance line is missing, and reads abbreviated dates", () => {
    const result = parsePaste("Oct. 3, 2026\n− $5.00 CAD\nNote\nSmarch 4, 2026\nShop\n− $6.00 CAD", today)

    expect(result.problems).toEqual([])
    expect(result.transactions.map((each) => [each.date, each.description, each.amount, each.balance])).toEqual([
      ["2026-10-03", "", -500, null],
      ["2026-10-03", "Note", -600, null]
    ])
  })

  it("finds nothing in text that isn't an activity page", () => {
    expect(parsePaste("hello\n$5.00\nworld", today)).toEqual({ transactions: [], problems: [] })
  })
})
