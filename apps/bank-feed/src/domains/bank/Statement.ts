import { Option, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Amount, money } from "./BankTransaction.ts"
import type { BankTransaction, Read } from "./BankTransaction.ts"

const columns = ["date", "transaction", "description", "amount", "balance", "currency"]

const fieldsOf = (line: string): ReadonlyArray<string> =>
  Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g), (found) => {
    const field = String(found[1])

    return field.startsWith(`"`) ? field.slice(1, -1).replaceAll(`""`, `"`) : field
  })

const centsOf = (text: string): Option.Option<Amount> =>
  /^-?\d+(\.\d{1,2})?$/.test(text) ? Option.some(Amount.make(Math.round(Number(text) * 100))) : Option.none()

const isDay = Schema.is(Day)

const rowOf = (fields: ReadonlyArray<string>): Option.Option<BankTransaction> => {
  const [date, kind, description, amount, balance] = fields.map(String)

  if (!isDay(date)) return Option.none()

  return Option.all({ amount: centsOf(String(amount)), balance: centsOf(String(balance)) }).pipe(
    Option.map((parsed) => ({
      date,
      description: String(description),
      kind: String(kind),
      amount: parsed.amount,
      balance: parsed.balance,
      pending: false
    }))
  )
}

type File = { readonly transactions: ReadonlyArray<BankTransaction>; readonly problems: ReadonlyArray<string> }

const fileOf = (text: string): File => {
  const [head, ...rows] = text.split(/\r?\n/).filter((line) => line.trim() !== "")

  if (head === undefined) return { transactions: [], problems: ["That file is empty"] }
  const names = fieldsOf(head)

  if (names.join() !== columns.join())
    return {
      transactions: [],
      problems: [`This isn't a Wealthsimple statement CSV: its columns are ${names.join(", ")}`]
    }

  return rows.reduce<File>(
    (file, row, index) =>
      Option.match(rowOf(fieldsOf(row)), {
        onNone: () => ({ ...file, problems: [...file.problems, `Row ${index + 2} can't be read: ${row}`] }),
        onSome: (transaction) => ({ ...file, transactions: [...file.transactions, transaction] })
      }),
    { transactions: [], problems: [] }
  )
}

const breakAt = (earlier: BankTransaction, later: BankTransaction): ReadonlyArray<string> => {
  const before = Number(later.balance) - later.amount

  if (before === earlier.balance) return []

  return [
    `${later.description} on ${later.date} doesn't add up: ${money(Number(later.balance))} after ${money(later.amount)} means ${money(before)} before it, but the transaction before shows ${money(Number(earlier.balance))}`
  ]
}

const chainProblems = (transactions: ReadonlyArray<BankTransaction>): ReadonlyArray<string> =>
  transactions.flatMap((later, index) =>
    transactions.slice(index - 1, index).flatMap((earlier) => breakAt(earlier, later))
  )

export const parseStatements = (texts: ReadonlyArray<string>): Read => {
  const files = texts.map(fileOf)
  const transactions = files.flatMap((file) => file.transactions)

  return { transactions, problems: [...files.flatMap((file) => file.problems), ...chainProblems(transactions)] }
}
