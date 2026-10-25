import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { DraggableBudgetTable, type DraggableBudgetTableProps } from "./DraggableBudgetTable"
import type { CategoryGroupView, CategoryRowView } from "../../types"

const mockGroups: CategoryGroupView[] = [
  {
    name: "Bills",
    sortOrder: 0,
    hidden: false,
    categories: [
      { name: "Rent", group: "Bills", sortOrder: 0, hidden: false, subCategories: [], target: null },
      { name: "Utilities", group: "Bills", sortOrder: 1, hidden: false, subCategories: [], target: null }
    ]
  },
  {
    name: "Food",
    sortOrder: 1,
    hidden: false,
    categories: [{ name: "Groceries", group: "Food", sortOrder: 0, hidden: false, subCategories: [], target: null }]
  }
]

const mockCatRows: Record<string, CategoryRowView> = {
  Rent: { category: "Rent", budgeted: 1500, activity: -1500, balance: 0 },
  Utilities: { category: "Utilities", budgeted: 200, activity: -150, balance: 50 },
  Groceries: { category: "Groceries", budgeted: 400, activity: -200, balance: 200 }
}

const defaultProps: DraggableBudgetTableProps = {
  groups: mockGroups,
  month: "2026-02",
  collapsed: new Set<string>(),
  onToggleCollapse: vi.fn(),
  getCategoryRow: (catId: string) => mockCatRows[catId] ?? null,
  onAssign: vi.fn().mockResolvedValue(undefined),
  onAddCategory: vi.fn(),
  selectedCategoryNames: new Set<string>(),
  onRowClick: vi.fn(),
  onCheckboxChange: vi.fn(),
  onGroupCheckboxChange: vi.fn(),
  onReorderGroups: vi.fn(),
  onReorderCategories: vi.fn(),
  onMoveCategory: vi.fn()
}

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("DraggableBudgetTable", () => {
  it("renders column headers", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    expect(screen.getByText("Category")).toBeInTheDocument()
    expect(screen.getByText("Assigned")).toBeInTheDocument()
    expect(screen.getByText("Activity")).toBeInTheDocument()
    expect(screen.getByText("Available")).toBeInTheDocument()
  })

  it("renders group names", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    expect(screen.getByText("Bills")).toBeInTheDocument()
    expect(screen.getByText("Food")).toBeInTheDocument()
  })

  it("renders category names when not collapsed", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    expect(screen.getByText("Rent")).toBeInTheDocument()
    expect(screen.getByText("Utilities")).toBeInTheDocument()
    expect(screen.getByText("Groceries")).toBeInTheDocument()
  })

  it("hides categories when group is collapsed", () => {
    wrap(<DraggableBudgetTable {...defaultProps} collapsed={new Set(["Bills"])} />)
    expect(screen.queryByText("Rent")).not.toBeInTheDocument()
    expect(screen.queryByText("Utilities")).not.toBeInTheDocument()
    expect(screen.getByText("Groceries")).toBeInTheDocument()
  })

  it("calls onToggleCollapse when group row is clicked", async () => {
    const onToggleCollapse = vi.fn()
    wrap(<DraggableBudgetTable {...defaultProps} onToggleCollapse={onToggleCollapse} />)
    await userEvent.click(screen.getByText("Bills"))
    expect(onToggleCollapse).toHaveBeenCalledWith("Bills")
  })

  it("renders empty table with no groups", () => {
    wrap(<DraggableBudgetTable {...defaultProps} groups={[]} />)
    expect(screen.getByText("Category")).toBeInTheDocument()
    expect(screen.queryByText("Bills")).not.toBeInTheDocument()
  })

  it("renders add category buttons for each group", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    expect(screen.getByLabelText("Add category to Bills")).toBeInTheDocument()
    expect(screen.getByLabelText("Add category to Food")).toBeInTheDocument()
  })

  it("calls onAddCategory when add button is clicked", async () => {
    const onAddCategory = vi.fn()
    wrap(<DraggableBudgetTable {...defaultProps} onAddCategory={onAddCategory} />)
    await userEvent.click(screen.getByLabelText("Add category to Bills"))
    expect(onAddCategory).toHaveBeenCalledWith("Bills")
  })

  it("renders group-level aggregated amounts", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    expect(screen.getByText("$1,700.00")).toBeInTheDocument()
  })

  it("renders checkboxes for group and category selection", () => {
    wrap(<DraggableBudgetTable {...defaultProps} />)
    const checkboxes = screen.getAllByRole("checkbox")
    // 2 group checkboxes + 3 category checkboxes = 5
    expect(checkboxes.length).toBeGreaterThanOrEqual(5)
  })

  it("does not render grip icons", () => {
    const { container } = wrap(<DraggableBudgetTable {...defaultProps} />)
    const grips = container.querySelectorAll(".tabler-icon-grip-vertical")
    expect(grips.length).toBe(0)
  })

  it("accepts focusedCategory prop", () => {
    // Should not throw
    wrap(<DraggableBudgetTable {...defaultProps} focusedCategory="Rent" />)
  })

  it("passes selectedCategoryNames to category rows", () => {
    const { container } = wrap(<DraggableBudgetTable {...defaultProps} selectedCategoryNames={new Set(["Rent"])} />)
    // The Rent row should have the selected background
    const rows = container.querySelectorAll("tr")
    const rentRow = Array.from(rows).find((r) => r.textContent?.includes("Rent") && !r.textContent?.includes("Bills"))
    expect(rentRow?.style.backgroundColor).toBe("var(--budget-selected-row-bg)")
  })
})
