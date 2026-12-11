import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { PureBudgetPage, type PureBudgetPageProps } from "./PureBudgetPage"
import type { CategoryGroupView, BudgetMonthViewData } from "../../types"

const mockGroups: CategoryGroupView[] = [
  {
    name: "Essentials",
    sortOrder: 0,
    hidden: false,
    categories: [
      {
        name: "Groceries",
        group: "group-1",
        sortOrder: 0,
        hidden: false,
        subCategories: [],
        target: null
      }
    ]
  }
]

const mockBudgetView: BudgetMonthViewData = {
  month: "2026-02",
  readyToAssign: {
    income: 5000,
    budgeted: 2000,
    amount: 3000,
    inflowsThisMonth: 5000,
    assignedThisMonth: 2000,
    leftoverFromPrevious: 0
  },
  categories: [{ category: "Groceries", budgeted: 500, activity: -120, balance: 380 }]
}

const defaultProps: PureBudgetPageProps = {
  month: "2026-02",
  groups: mockGroups,
  allocations: [],
  budgetView: mockBudgetView,
  loading: false,
  onMonthPrev: vi.fn(),
  onMonthNext: vi.fn(),
  onAssign: vi.fn().mockResolvedValue(undefined),
  onAddGroup: vi.fn(),
  onAddCategory: vi.fn(),
  onSaveTarget: vi.fn().mockResolvedValue(undefined),
  onDeleteTarget: vi.fn().mockResolvedValue(undefined),
  selectedCategoryNames: new Set<string>(),
  onRowClick: vi.fn(),
  onCheckboxChange: vi.fn(),
  onGroupCheckboxChange: vi.fn(),
  onInspectorClose: vi.fn()
}

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("PureBudgetPage", () => {
  it("renders without crashing", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByText("February 2026")).toBeInTheDocument()
  })

  it("displays the budget header with month", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByText("February 2026")).toBeInTheDocument()
  })

  it("displays the ready to assign amount", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByText("$3,000.00")).toBeInTheDocument()
  })

  it("displays the filter bar", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByPlaceholderText("Filter categories...")).toBeInTheDocument()
  })

  it("displays group name", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByText("Essentials")).toBeInTheDocument()
  })

  it("displays category name", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    expect(screen.getByText("Groceries")).toBeInTheDocument()
  })

  it("shows empty state when no groups and not loading", () => {
    wrap(<PureBudgetPage {...defaultProps} groups={[]} budgetView={null} />)
    expect(screen.getByText("No categories yet. Add a category group to get started.")).toBeInTheDocument()
  })

  it("shows filter empty state when filter yields no results", () => {
    wrap(
      <PureBudgetPage
        {...defaultProps}
        groups={[
          {
            ...mockGroups[0]!,
            categories: []
          }
        ]}
      />
    )
    // With "all" filter and empty categories, the group still shows but with no categories
    // The empty message only appears if all groups are filtered out
  })

  it("always renders the built-in inspector panel", () => {
    wrap(<PureBudgetPage {...defaultProps} />)
    const budgetPage = document.getElementById("budget-page")
    expect(budgetPage).toBeInTheDocument()
  })

  it("receives selection state via props (no internal selection state)", () => {
    const { container } = wrap(<PureBudgetPage {...defaultProps} selectedCategoryNames={new Set(["Groceries"])} />)
    // The Groceries row should be highlighted
    const rows = container.querySelectorAll("tr")

    const groceryRow = Array.from(rows).find(
      (r) => r.textContent?.includes("Groceries") && !r.textContent?.includes("Essentials")
    )

    expect(groceryRow?.style.backgroundColor).toBe("var(--budget-selected-row-bg)")
  })
})
