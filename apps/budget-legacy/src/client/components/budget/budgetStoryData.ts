/**
 * Shared mock data for budget-related stories.
 * Story infrastructure only — NOT exported from index.ts.
 */
import type { CategoryGroupView, CategoryRowView } from "../../types"

export const interactiveGroups: CategoryGroupView[] = [
  {
    name: "🏠 Fixed Bills",
    sortOrder: 0,
    hidden: false,
    categories: [
      {
        name: "🏠 Rent",
        group: "🏠 Fixed Bills",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-rent",
          type: "monthly",
          targetAmount: 1800,
          dayOfWeek: null,
          dayOfMonth: 1,
          targetDate: null,
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      },
      {
        name: "⚡ Electricity",
        group: "🏠 Fixed Bills",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-elec",
          type: "monthly",
          targetAmount: 120,
          dayOfWeek: null,
          dayOfMonth: 15,
          targetDate: null,
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      },
      {
        name: "🌐 Internet",
        group: "🏠 Fixed Bills",
        sortOrder: 2,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-inet",
          type: "monthly",
          targetAmount: 75,
          dayOfWeek: null,
          dayOfMonth: 20,
          targetDate: null,
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      },
      {
        name: "🛡️ Insurance",
        group: "🏠 Fixed Bills",
        sortOrder: 3,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-ins",
          type: "monthly",
          targetAmount: 220,
          dayOfWeek: null,
          dayOfMonth: 1,
          targetDate: null,
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      }
    ]
  },
  {
    name: "🍽️ Flexible Spending",
    sortOrder: 1,
    hidden: false,
    categories: [
      {
        name: "🛒 Groceries",
        group: "🍽️ Flexible Spending",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-groc",
          type: "monthly",
          targetAmount: 500,
          dayOfWeek: null,
          dayOfMonth: 0,
          targetDate: null,
          nextPeriodBehavior: "refill",
          customBehavior: null
        }
      },
      {
        name: "🍽️ Dining Out",
        group: "🍽️ Flexible Spending",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-dine",
          type: "monthly",
          targetAmount: 200,
          dayOfWeek: null,
          dayOfMonth: 0,
          targetDate: null,
          nextPeriodBehavior: "refill",
          customBehavior: null
        }
      },
      {
        name: "☕ Coffee",
        group: "🍽️ Flexible Spending",
        sortOrder: 2,
        hidden: false,
        subCategories: [],
        target: null
      },
      {
        name: "⛽ Gas",
        group: "🍽️ Flexible Spending",
        sortOrder: 3,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-gas",
          type: "monthly",
          targetAmount: 150,
          dayOfWeek: null,
          dayOfMonth: 0,
          targetDate: null,
          nextPeriodBehavior: "refill",
          customBehavior: null
        }
      }
    ]
  },
  {
    name: "📅 Annual Bills",
    sortOrder: 2,
    hidden: false,
    categories: [
      {
        name: "🚗 Car Registration",
        group: "📅 Annual Bills",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-carreg",
          type: "yearly",
          targetAmount: 350,
          dayOfWeek: null,
          dayOfMonth: null,
          targetDate: "2026-09-01",
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      },
      {
        name: "📦 Amazon Prime",
        group: "📅 Annual Bills",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-prime",
          type: "yearly",
          targetAmount: 139,
          dayOfWeek: null,
          dayOfMonth: null,
          targetDate: "2026-11-15",
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      }
    ]
  },
  {
    name: "🎁 Wish Farm",
    sortOrder: 3,
    hidden: false,
    categories: [
      {
        name: "💻 New Laptop",
        group: "🎁 Wish Farm",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-laptop",
          type: "custom",
          targetAmount: 2000,
          dayOfWeek: null,
          dayOfMonth: null,
          targetDate: null,
          nextPeriodBehavior: null,
          customBehavior: "set_aside"
        }
      },
      {
        name: "✈️ Vacation",
        group: "🎁 Wish Farm",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-vacation",
          type: "custom",
          targetAmount: 3000,
          dayOfWeek: null,
          dayOfMonth: null,
          targetDate: null,
          nextPeriodBehavior: null,
          customBehavior: "set_aside"
        }
      }
    ]
  },
  {
    name: "🏦 Savings Goals",
    sortOrder: 4,
    hidden: false,
    categories: [
      {
        name: "🏦 Emergency Fund",
        group: "🏦 Savings Goals",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-emerg",
          type: "custom",
          targetAmount: 10000,
          dayOfWeek: null,
          dayOfMonth: null,
          targetDate: null,
          nextPeriodBehavior: null,
          customBehavior: "balance"
        }
      },
      {
        name: "🏦 Retirement",
        group: "🏦 Savings Goals",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-retire",
          type: "monthly",
          targetAmount: 500,
          dayOfWeek: null,
          dayOfMonth: 1,
          targetDate: null,
          nextPeriodBehavior: "set_aside",
          customBehavior: null
        }
      }
    ]
  },
  {
    name: "👤 Personal",
    sortOrder: 5,
    hidden: false,
    categories: [
      { name: "👕 Clothing", group: "👤 Personal", sortOrder: 0, hidden: false, subCategories: [], target: null },
      { name: "🎁 Gifts", group: "👤 Personal", sortOrder: 1, hidden: false, subCategories: [], target: null },
      {
        name: "🎉 Fun Money",
        group: "👤 Personal",
        sortOrder: 2,
        hidden: false,
        subCategories: [],
        target: {
          id: "t-fun",
          type: "monthly",
          targetAmount: 100,
          dayOfWeek: null,
          dayOfMonth: 0,
          targetDate: null,
          nextPeriodBehavior: "refill",
          customBehavior: null
        }
      }
    ]
  }
]

export const interactiveCatRows: CategoryRowView[] = [
  { category: "🏠 Rent", budgeted: 1800, activity: -1800, balance: 0 },
  { category: "⚡ Electricity", budgeted: 80, activity: -95, balance: -15 },
  { category: "🌐 Internet", budgeted: 75, activity: -75, balance: 0 },
  { category: "🛡️ Insurance", budgeted: 220, activity: -220, balance: 0 },
  { category: "🛒 Groceries", budgeted: 500, activity: -320, balance: 180 },
  { category: "🍽️ Dining Out", budgeted: 150, activity: -175, balance: -25 },
  { category: "☕ Coffee", budgeted: 40, activity: -38, balance: 2 },
  { category: "⛽ Gas", budgeted: 150, activity: -90, balance: 60 },
  { category: "🚗 Car Registration", budgeted: 50, activity: 0, balance: 200 },
  { category: "📦 Amazon Prime", budgeted: 12, activity: 0, balance: 48 },
  { category: "💻 New Laptop", budgeted: 200, activity: 0, balance: 800 },
  { category: "✈️ Vacation", budgeted: 150, activity: 0, balance: 450 },
  { category: "🏦 Emergency Fund", budgeted: 300, activity: 0, balance: 4200 },
  { category: "🏦 Retirement", budgeted: 500, activity: 0, balance: 500 },
  { category: "👕 Clothing", budgeted: 0, activity: -65, balance: -65 },
  { category: "🎁 Gifts", budgeted: 50, activity: 0, balance: 50 },
  { category: "🎉 Fun Money", budgeted: 100, activity: -45, balance: 55 }
]

export const interactivePrevCatRows: CategoryRowView[] = [
  { category: "🏠 Rent", budgeted: 1800, activity: -1800, balance: 0 },
  { category: "⚡ Electricity", budgeted: 110, activity: -110, balance: 0 },
  { category: "🌐 Internet", budgeted: 75, activity: -75, balance: 0 },
  { category: "🛡️ Insurance", budgeted: 220, activity: -220, balance: 0 },
  { category: "🛒 Groceries", budgeted: 500, activity: -480, balance: 20 },
  { category: "🍽️ Dining Out", budgeted: 200, activity: -195, balance: 5 },
  { category: "☕ Coffee", budgeted: 30, activity: -28, balance: 2 },
  { category: "⛽ Gas", budgeted: 150, activity: -130, balance: 20 },
  { category: "🚗 Car Registration", budgeted: 50, activity: 0, balance: 150 },
  { category: "📦 Amazon Prime", budgeted: 12, activity: 0, balance: 36 },
  { category: "💻 New Laptop", budgeted: 200, activity: 0, balance: 600 },
  { category: "✈️ Vacation", budgeted: 150, activity: 0, balance: 300 },
  { category: "🏦 Emergency Fund", budgeted: 300, activity: 0, balance: 3900 },
  { category: "🏦 Retirement", budgeted: 500, activity: 0, balance: 500 },
  { category: "👕 Clothing", budgeted: 50, activity: -50, balance: 0 },
  { category: "🎁 Gifts", budgeted: 0, activity: 0, balance: 0 },
  { category: "🎉 Fun Money", budgeted: 100, activity: -100, balance: 0 }
]

export const MONTHS = ["2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]

export const computeReadyToAssign = (rows: CategoryRowView[]) => {
  const totalBudgeted = rows.reduce((s, r) => s + r.budgeted, 0)
  const income = 6200

  return {
    income,
    budgeted: totalBudgeted,
    amount: income - totalBudgeted,
    inflowsThisMonth: income,
    assignedThisMonth: totalBudgeted,
    leftoverFromPrevious: 0
  }
}
