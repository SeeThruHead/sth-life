import { dollars } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { accountId } from "./accounts.ts"
import type { Amount, GroupShape } from "../../domains/transactions/IncomeExpense.ts"

export const months = Array.from({ length: 12 }, (_, index) => addMonths(Month.make("2025-03"), index))

export const groups: ReadonlyArray<GroupShape> = [
  {
    id: "bills",
    name: "🏠 Fixed Bills",
    categories: [
      { id: "rent", name: "🏠 Rent" },
      { id: "electricity", name: "⚡ Electricity" },
      { id: "internet", name: "🌐 Internet" }
    ]
  },
  {
    id: "living",
    name: "🍽️ Flexible Spending",
    categories: [
      { id: "groceries", name: "🛒 Groceries" },
      { id: "dining", name: "🍽️ Dining Out" },
      { id: "coffee", name: "☕ Coffee" }
    ]
  },
  {
    id: "fun",
    name: "🎉 Fun",
    categories: [
      { id: "games", name: "🎮 Games" },
      { id: "vacation", name: "✈️ Vacation" }
    ]
  }
]

const sources: Record<string, string> = { acme: "ACME Corp", side: "Side Project", refund: "Tax Refund" }

export const sourceName = (key: string): string => sources[key] ?? key

const wave = (index: number, low: number, high: number) => low + ((index * 37) % 11) * ((high - low) / 10)

export const income: ReadonlyArray<Amount> = months.flatMap((month, index) => [
  { month, key: "acme", amount: dollars(7000) },
  ...(index % 3 === 1 ? [{ month, key: "side", amount: dollars(wave(index, 150, 600)) }] : []),
  ...(index === 1 ? [{ month, key: "refund", amount: dollars(1240) }] : [])
])

export const spending: ReadonlyArray<Amount> = months.flatMap((month, index) => [
  { month, key: "rent", amount: dollars(-1800) },
  { month, key: "electricity", amount: dollars(-wave(index, 70, 130)) },
  { month, key: "internet", amount: dollars(-75) },
  { month, key: "groceries", amount: dollars(-wave(index + 3, 320, 480)) },
  { month, key: "dining", amount: dollars(-wave(index + 5, 60, 240)) },
  { month, key: "coffee", amount: dollars(-wave(index + 7, 25, 55)) },
  ...(index % 4 === 2 ? [{ month, key: "games", amount: dollars(-wave(index, 20, 90)) }] : []),
  ...(index === 4 ? [{ month, key: "vacation", amount: dollars(-6400) }] : [])
])

const accountRow = (n: number, month: Month, working: number) => ({
  accountId: accountId(n),
  month,
  cleared: dollars(working),
  working: dollars(working)
})

export const balances = months.flatMap((month, index) => [
  accountRow(1, month, 2000 + index * 150 + wave(index, 0, 400)),
  accountRow(2, month, 5000 + index * 400),
  accountRow(3, month, 10000 + index * 600 - (index === 6 ? 1500 : 0)),
  accountRow(4, month, -18000 + index * 450),
  accountRow(5, month, -800 + wave(index + 2, -300, 300))
])

export const balanceAccounts = [
  { id: accountId(1), name: "Chequing" },
  { id: accountId(2), name: "Savings" },
  { id: accountId(3), name: "RRSP" },
  { id: accountId(4), name: "Car Loan" },
  { id: accountId(5), name: "Visa" }
]
