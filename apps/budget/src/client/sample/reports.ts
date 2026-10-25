import { AccountName } from "../../domains/configuration/Account.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import type { Amount, GroupShape } from "../../domains/transactions/IncomeExpense.ts"
import { Payee } from "../../domains/transactions/Transaction.ts"
import { PayeeId } from "../../kernel/Ids.ts"
import type { CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { accountId } from "./accounts.ts"
import { categoryId, groupId } from "./budget.ts"

export type ReportName = CategoryName | GroupName | Payee

export const months = Array.from({ length: 12 }, (_, index) => addMonths(Month.make("2025-03"), index))

const rent = categoryId(901)
const electricity = categoryId(902)
const internet = categoryId(903)
const groceries = categoryId(904)
const dining = categoryId(905)
const coffee = categoryId(906)
const games = categoryId(907)
const vacation = categoryId(908)

const category = (id: CategoryId, name: string) => ({ id, name: CategoryName.make(name) })

export const groups: ReadonlyArray<GroupShape<ReportName>> = [
  {
    id: groupId(901),
    name: GroupName.make("🏠 Fixed Bills"),
    categories: [category(rent, "🏠 Rent"), category(electricity, "⚡ Electricity"), category(internet, "🌐 Internet")]
  },
  {
    id: groupId(902),
    name: GroupName.make("🍽️ Flexible Spending"),
    categories: [category(groceries, "🛒 Groceries"), category(dining, "🍽️ Dining Out"), category(coffee, "☕ Coffee")]
  },
  {
    id: groupId(903),
    name: GroupName.make("🎉 Fun"),
    categories: [category(games, "🎮 Games"), category(vacation, "✈️ Vacation")]
  }
]

const payeeId = (index: number) => PayeeId.make(`01900000-0000-7000-8000-d${String(index).padStart(11, "0")}`)

const acme = payeeId(1)
const side = payeeId(2)
const refund = payeeId(3)

const sources = new Map<PayeeId, Payee>([
  [acme, Payee.make("ACME Corp")],
  [side, Payee.make("Side Project")],
  [refund, Payee.make("Tax Refund")]
])

export const sourceName = (key: PayeeId): ReportName => sources.get(key) ?? Payee.make("Unknown")

const wave = (index: number, low: number, high: number) => low + ((index * 37) % 11) * ((high - low) / 10)

export const income: ReadonlyArray<Amount<PayeeId>> = months.flatMap((month, index) => [
  { month, key: acme, amount: dollars(7000) },
  ...(index % 3 === 1 ? [{ month, key: side, amount: dollars(wave(index, 150, 600)) }] : []),
  ...(index === 1 ? [{ month, key: refund, amount: dollars(1240) }] : [])
])

export const spending: ReadonlyArray<Amount<CategoryId>> = months.flatMap((month, index) => [
  { month, key: rent, amount: dollars(-1800) },
  { month, key: electricity, amount: dollars(-wave(index, 70, 130)) },
  { month, key: internet, amount: dollars(-75) },
  { month, key: groceries, amount: dollars(-wave(index + 3, 320, 480)) },
  { month, key: dining, amount: dollars(-wave(index + 5, 60, 240)) },
  { month, key: coffee, amount: dollars(-wave(index + 7, 25, 55)) },
  ...(index % 4 === 2 ? [{ month, key: games, amount: dollars(-wave(index, 20, 90)) }] : []),
  ...(index === 4 ? [{ month, key: vacation, amount: dollars(-6400) }] : [])
])

const accountRow = (n: number, month: Month, working: number) => ({
  accountId: accountId(n),
  month,
  cleared: dollars(working),
  working: dollars(working)
})

const balanceRows = (span: ReadonlyArray<Month>) =>
  span.flatMap((month, index) => [
    accountRow(1, month, 2000 + index * 150 + wave(index, 0, 400)),
    accountRow(2, month, 5000 + index * 400),
    accountRow(3, month, 10000 + index * 600 - (index === 6 ? 1500 : 0)),
    accountRow(4, month, -18000 + index * 450),
    accountRow(5, month, -800 + wave(index + 2, -300, 300))
  ])

export const balances = balanceRows(months)

export const twoYears = Array.from({ length: 24 }, (_, index) => addMonths(Month.make("2024-03"), index))

export const twoYearBalances = balanceRows(twoYears)

export const balanceAccounts = [
  { id: accountId(1), name: AccountName.make("Chequing") },
  { id: accountId(2), name: AccountName.make("Savings") },
  { id: accountId(3), name: AccountName.make("RRSP") },
  { id: accountId(4), name: AccountName.make("Car Loan") },
  { id: accountId(5), name: AccountName.make("Visa") }
]
