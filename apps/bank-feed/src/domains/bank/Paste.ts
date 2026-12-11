import { Option } from "effect"
import { addDays, Day } from "@sth-life/kernel/Day.ts"
import { Amount, money } from "./BankTransaction.ts"
import type { BankTransaction, Read } from "./BankTransaction.ts"

const months = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december"
]

const monthOf = (name: string): number => months.findIndex((month) => month.startsWith(name.toLowerCase())) + 1

const padded = (value: number): string => String(value).padStart(2, "0")

const datedHeader = (line: string): Option.Option<Day> => {
  const found = /^([A-Za-z]{3,9})\.? (\d{1,2}), (\d{4})$/.exec(line)

  if (found === null) return Option.none()
  const month = monthOf(String(found[1]))

  if (month === 0) return Option.none()

  return Option.some(Day.make(`${found[3]}-${padded(month)}-${padded(Number(found[2]))}`))
}

const dayHeader = (line: string, today: Day): Option.Option<Day> => {
  if (line === "Today") return Option.some(today)

  if (line === "Yesterday") return Option.some(addDays(today, -1))

  return datedHeader(line)
}

const moneyLine = (line: string): Option.Option<Amount> => {
  const found = /^\*?([−-])?\s*\$([\d,]+\.\d{2})(?:\s*[A-Z]{3})?$/.exec(line)

  if (found === null) return Option.none()
  const cents = Math.round(Number(String(found[2]).replaceAll(",", "")) * 100)

  return Option.some(Amount.make(found[1] === undefined ? cents : -cents))
}

const isLabel = (line: string): boolean => line.includes("•") || line === "Pending" || /\.\s+[A-Z]/.test(line)

type Scan = {
  readonly day: Option.Option<Day>
  readonly block: ReadonlyArray<string>
  readonly awaitingBalance: boolean
  readonly transactions: ReadonlyArray<BankTransaction>
}

const started: Scan = { day: Option.none(), block: [], awaitingBalance: false, transactions: [] }

const withBalance = (scan: Scan, balance: Amount): Scan => ({
  ...scan,
  awaitingBalance: false,
  transactions: scan.transactions.map((each, index) =>
    index === scan.transactions.length - 1 ? { ...each, balance } : each
  )
})

const transactionFrom = (block: ReadonlyArray<string>, date: Day, amount: Amount): BankTransaction => {
  const texts = block.filter((line) => !isLabel(line))

  return {
    date,
    description: texts[0] ?? "",
    kind: texts[1] ?? null,
    amount,
    balance: null,
    pending: block.includes("Pending")
  }
}

const withAmount = (scan: Scan, date: Day, amount: Amount): Scan => ({
  ...scan,
  block: [],
  awaitingBalance: true,
  transactions: [...scan.transactions, transactionFrom(scan.block, date, amount)]
})

const onMoney = (scan: Scan, amount: Amount): Scan => {
  if (scan.awaitingBalance) return withBalance(scan, amount)

  return Option.match(scan.day, {
    onNone: () => ({ ...scan, block: [] }),
    onSome: (date) => withAmount(scan, date, amount)
  })
}

const step =
  (today: Day) =>
  (scan: Scan, line: string): Scan =>
    Option.match(dayHeader(line, today), {
      onSome: (day) => ({ ...scan, day: Option.some(day), block: [], awaitingBalance: false }),
      onNone: () =>
        Option.match(moneyLine(line), {
          onSome: (amount) => onMoney(scan, amount),
          onNone: () => ({ ...scan, awaitingBalance: false, block: [...scan.block, line] })
        })
    })

const breakAt = (newer: BankTransaction, older: BankTransaction): ReadonlyArray<string> => {
  if (newer.balance === null || older.balance === null) return []
  const before = newer.balance - newer.amount

  if (before === older.balance) return []

  return [
    `${newer.description} on ${newer.date} doesn't add up: ${money(newer.balance)} after ${money(newer.amount)} means ${money(before)} before it, but the next transaction shows ${money(older.balance)}`
  ]
}

type Check = { readonly newer: Option.Option<BankTransaction>; readonly problems: ReadonlyArray<string> }

const checked = (check: Check, older: BankTransaction): Check => ({
  newer: Option.some(older),
  problems: Option.match(check.newer, {
    onNone: () => check.problems,
    onSome: (newer) => [...check.problems, ...breakAt(newer, older)]
  })
})

const problemsIn = (transactions: ReadonlyArray<BankTransaction>): ReadonlyArray<string> =>
  transactions.reduce(checked, { newer: Option.none(), problems: [] }).problems

export const parsePaste = (text: string, today: Day): Read => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")

  const { transactions } = lines.reduce(step(today), started)

  return { transactions, problems: problemsIn(transactions) }
}
