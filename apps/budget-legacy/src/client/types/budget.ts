export interface TargetView {
  id: string
  type: "weekly" | "monthly" | "yearly" | "custom"
  targetAmount: number
  dayOfWeek: number | null
  dayOfMonth: number | null
  targetDate: string | null
  nextPeriodBehavior: "set_aside" | "refill" | null
  customBehavior: "set_aside" | "refill" | "balance" | null
}

export interface SubCategoryView {
  name: string
  category: string
  sortOrder: number
  hidden: boolean
}

export interface CategoryView {
  name: string
  group: string
  sortOrder: number
  hidden: boolean
  subCategories: SubCategoryView[]
  target: TargetView | null
}

export interface CategoryGroupView {
  name: string
  sortOrder: number
  hidden: boolean
  categories: CategoryView[]
}

export interface MonthlyBudgetView {
  budgetId: string
  month: string
  category: string | null
  subCategory: string | null
  assigned: number
}

export interface ReadyToAssignView {
  income: number
  budgeted: number
  amount: number
  inflowsThisMonth: number
  assignedThisMonth: number
  leftoverFromPrevious: number
}

export interface CategoryRowView {
  category: string
  budgeted: number
  activity: number
  balance: number
}

export interface BudgetMonthViewData {
  month: string
  readyToAssign: ReadyToAssignView
  categories: CategoryRowView[]
}
