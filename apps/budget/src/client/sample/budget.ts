import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryName, GroupName, withCategoryHidden } from "../../domains/configuration/Category.ts"
import type { Category, CategoryGroup, Target } from "../../domains/configuration/Category.ts"
import type { Held } from "../../domains/transactions/Assigning.ts"
import type { BudgetMonth, CategoryMonth } from "../../domains/transactions/BudgetMonth.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"

const uuid = (prefix: string, index: number) =>
  `01900000-0000-7000-8000-${prefix}${String(index).padStart(12 - prefix.length, "0")}`

export const categoryId = (index: number) => CategoryId.make(uuid("c", index))

export const groupId = (index: number) => CategoryGroupId.make(uuid("b", index))

const monthly = (amount: number, dueDay: number, next: "set_aside" | "refill" = "set_aside"): Target => ({
  _tag: "Monthly",
  amount: dollars(amount),
  dueDay,
  next
})

const yearly = (amount: number, date: string): Target => ({
  _tag: "Yearly",
  amount: dollars(amount),
  date: Day.make(date),
  next: "set_aside"
})

const category = (index: number, name: string, target: Target | null): Category => ({
  id: categoryId(index),
  name: CategoryName.make(name),
  hidden: false,
  note: "",
  target
})

const group = (index: number, name: string, categories: ReadonlyArray<Category>): CategoryGroup => ({
  id: groupId(index),
  name: GroupName.make(name),
  hidden: false,
  categories
})

export const groups: ReadonlyArray<CategoryGroup> = [
  group(1, "🏠 Fixed Bills", [
    category(1, "🏠 Rent", monthly(1800, 1)),
    category(2, "⚡ Electricity", monthly(80, 15)),
    category(3, "🌐 Internet", monthly(75, 20)),
    category(4, "🛡️ Insurance", monthly(220, 1))
  ]),
  group(2, "🍽️ Flexible Spending", [
    category(5, "🛒 Groceries", monthly(500, 0, "refill")),
    category(6, "🍽️ Dining Out", monthly(150, 0, "refill")),
    category(7, "☕ Coffee", null),
    category(8, "⛽ Gas", monthly(150, 0))
  ]),
  group(3, "📅 Annual Bills", [
    category(9, "🚗 Car Registration", yearly(600, "2026-09-01")),
    category(10, "📦 Amazon Prime", yearly(139, "2026-07-15")),
    category(13, "🎄 Gifts", yearly(400, "2026-12-01"))
  ]),
  group(4, "🎁 Saving For", [
    category(11, "💻 New Laptop", yearly(1500, "2026-11-01")),
    category(12, "✈️ Vacation", yearly(3000, "2026-12-01"))
  ])
]

const entry = (index: number, assigned: number, activity: number, available: number): CategoryMonth => ({
  categoryId: categoryId(index),
  assigned: dollars(assigned),
  activity: dollars(activity),
  available: dollars(available)
})

const spent = (index: number, payee: string, amount: number) => ({
  categoryId: categoryId(index),
  payee,
  amount: dollars(amount)
})

export const february: BudgetMonth = {
  month: Month.make("2026-02"),
  leftover: dollars(1250),
  inflows: dollars(4000),
  categories: [
    entry(1, 1800, -1800, 0),
    entry(2, 80, -95, -15),
    entry(3, 75, -75, 0),
    entry(4, 220, -220, 0),
    entry(5, 500, -320, 180),
    entry(6, 150, -175, -25),
    entry(7, 40, -38, 2),
    entry(8, 150, -90, 60),
    entry(9, 50, 0, 200),
    entry(10, 12, 0, 48),
    entry(13, 0, 0, -40),
    entry(11, 200, 0, 800),
    entry(12, 150, 0, 450)
  ],
  lastMonth: [
    entry(1, 1800, -1800, 0),
    entry(2, 80, -82.4, -2.4),
    entry(3, 75, -75, 0),
    entry(4, 220, -220, 0),
    entry(5, 480, -455.2, 24.8),
    entry(6, 150, -132.1, 17.9),
    entry(7, 40, -36.5, 3.5),
    entry(8, 150, -118, 32),
    entry(9, 50, 0, 150),
    entry(10, 12, 0, 36),
    entry(11, 200, 0, 600),
    entry(12, 150, 0, 300)
  ],
  spending: [
    spent(1, "Landlord Properties", -1800),
    spent(2, "Hydro One", -95),
    spent(3, "Bell Canada", -75),
    spent(4, "Intact Insurance", -220),
    spent(5, "Loblaws", -85.92),
    spent(5, "Costco", -112.5),
    spent(5, "Loblaws", -95.8),
    spent(5, "No Frills", -25.78),
    spent(6, "Uber Eats", -127.43),
    spent(6, "The Keg", -57.57),
    spent(6, "Uber Eats refund", 10),
    spent(7, "Tim Hortons", -6.25),
    spent(7, "Tim Hortons", -5.75),
    spent(7, "Starbucks", -8.5),
    spent(7, "Second Cup", -17.5),
    spent(8, "Shell Gas", -45),
    spent(8, "Esso", -45)
  ]
}

const held = (month: string, index: number, has: number): Held => ({
  month: Month.make(month),
  categoryId: categoryId(index),
  has: dollars(has)
})

export const ahead: ReadonlyArray<Held> = [held("2026-03", 6, 150), held("2026-03", 12, 150), held("2026-04", 13, 60)]

export const emptyMonth: BudgetMonth = {
  month: Month.make("2026-02"),
  leftover: dollars(0),
  inflows: dollars(0),
  categories: [],
  lastMonth: [],
  spending: []
}

export const withHidden: ReadonlyArray<CategoryGroup> = withCategoryHidden(groups, categoryId(7), true)
