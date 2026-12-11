import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { PureBudgetPage } from "./PureBudgetPage"
import { useBudgetStoryState } from "./useBudgetStoryState"
import type { CategoryGroupView, CategoryRowView, BudgetMonthViewData, MonthlyBudgetView } from "../../types"

const mockGroups: CategoryGroupView[] = [
  {
    name: "🏠 Bills",
    sortOrder: 0,
    hidden: false,
    categories: [
      { name: "🏠 Rent", group: "🏠 Bills", sortOrder: 0, hidden: false, subCategories: [], target: null },
      { name: "🔧 Utilities", group: "🏠 Bills", sortOrder: 1, hidden: false, subCategories: [], target: null }
    ]
  },
  {
    name: "🍽️ Food",
    sortOrder: 1,
    hidden: false,
    categories: [
      { name: "🛒 Groceries", group: "🍽️ Food", sortOrder: 0, hidden: false, subCategories: [], target: null },
      {
        name: "🍽️ Dining Out",
        group: "🍽️ Food",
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
      }
    ]
  }
]

const mockCategoryRows: CategoryRowView[] = [
  { category: "🏠 Rent", budgeted: 1500, activity: -1500, balance: 0 },
  { category: "🔧 Utilities", budgeted: 200, activity: -150, balance: 50 },
  { category: "🛒 Groceries", budgeted: 400, activity: -200, balance: 200 },
  { category: "🍽️ Dining Out", budgeted: 150, activity: -175, balance: -25 }
]

const mockReadyToAssign = {
  income: 5000,
  budgeted: 2100,
  amount: 500,
  inflowsThisMonth: 5000,
  assignedThisMonth: 2100,
  leftoverFromPrevious: 0
}

const mockBudgetView: BudgetMonthViewData = {
  month: "2026-02",
  readyToAssign: mockReadyToAssign,
  categories: mockCategoryRows
}

const mockAllocations: MonthlyBudgetView[] = [
  { budgetId: "b-1", category: "🏠 Rent", subCategory: null, month: "2026-02", assigned: 1500 },
  { budgetId: "b-2", category: "🔧 Utilities", subCategory: null, month: "2026-02", assigned: 200 },
  { budgetId: "b-3", category: "🛒 Groceries", subCategory: null, month: "2026-02", assigned: 400 },
  { budgetId: "b-4", category: "🍽️ Dining Out", subCategory: null, month: "2026-02", assigned: 150 }
]

const meta: Meta<typeof PureBudgetPage> = {
  title: "Budget/PureBudgetPage",
  component: PureBudgetPage,
  tags: ["autodocs"],
  args: {
    month: "2026-02",
    groups: mockGroups,
    allocations: mockAllocations,
    budgetView: mockBudgetView,
    loading: false,
    onMonthPrev: fn(),
    onMonthNext: fn(),
    onAssign: fn(),
    onAddGroup: fn(),
    onAddCategory: fn(),
    onBulkAssignUnderfunded: fn(),
    onBulkResetAssigned: fn(),
    onBulkResetAvailable: fn(),
    onRenameCategory: fn(),
    onReorderGroups: fn(),
    onReorderCategories: fn(),
    onMoveCategory: fn(),
    onSaveTarget: fn(),
    onDeleteTarget: fn(),
    canUndo: false,
    canRedo: false,
    onUndo: fn(),
    onRedo: fn(),
    selectedCategoryNames: new Set<string>(),
    onRowClick: fn(),
    onCheckboxChange: fn(),
    onGroupCheckboxChange: fn(),
    onInspectorClose: fn(),
    monthlyTotalBudgeted: 2250,
    monthlyTotalActivity: -2025,
    monthlyTotalAvailable: 225
  }
}

export default meta

type Story = StoryObj<typeof PureBudgetPage>

export const EmptyBudget: Story = {
  args: {
    groups: [],
    allocations: [],
    budgetView: {
      month: "2026-02",
      readyToAssign: {
        income: 0,
        budgeted: 0,
        amount: 0,
        inflowsThisMonth: 0,
        assignedThisMonth: 0,
        leftoverFromPrevious: 0
      },
      categories: []
    }
  }
}

export const WithGroupsAndCategories: Story = {}

export const Loading: Story = {
  args: {
    groups: [],
    allocations: [],
    budgetView: null,
    loading: true
  }
}

export const DifferentMonth: Story = {
  args: {
    month: "2025-12",
    budgetView: {
      month: "2025-12",
      readyToAssign: {
        income: 6000,
        budgeted: 2100,
        amount: 1200,
        inflowsThisMonth: 6000,
        assignedThisMonth: 2100,
        leftoverFromPrevious: 0
      },
      categories: mockCategoryRows
    }
  }
}

export const NegativeReadyToAssign: Story = {
  args: {
    budgetView: {
      month: "2026-02",
      readyToAssign: {
        income: 2000,
        budgeted: 2350,
        amount: -350,
        inflowsThisMonth: 2000,
        assignedThisMonth: 2350,
        leftoverFromPrevious: 0
      },
      categories: mockCategoryRows
    }
  }
}

export const WithUndoRedo: Story = {
  args: {
    canUndo: true,
    canRedo: true
  }
}

/* ------------------------------------------------------------------ */
/*  FullPageInteractive – rich, stateful, realistic demo              */
/* ------------------------------------------------------------------ */

const FullPageInteractiveRender = () => {
  const state = useBudgetStoryState()

  return (
    <PureBudgetPage
      {...state}
      loading={false}
      onAddGroup={() => console.log("Add group")}
      onAddCategory={(group) => console.log("Add category", group)}
    />
  )
}

export const FullPageInteractive: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <FullPageInteractiveRender />
}
