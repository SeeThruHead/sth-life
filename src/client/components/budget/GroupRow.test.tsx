import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider, Table } from "@mantine/core"
import { GroupRow, type GroupRowProps } from "./GroupRow"
import type { CategoryGroupView, CategoryRowView } from "../../types"

const mockGroup: CategoryGroupView = {
  name: "Bills",
  sortOrder: 0,
  hidden: false,
  categories: [
    {
      name: "Rent",
      group: "Bills",
      sortOrder: 0,
      hidden: false,
      subCategories: [],
      target: null
    },
    {
      name: "Utilities",
      group: "Bills",
      sortOrder: 1,
      hidden: false,
      subCategories: [],
      target: null
    }
  ]
}

const mockCategoryRows: Record<string, CategoryRowView> = {
  Rent: { category: "Rent", budgeted: 1000, activity: -1000, balance: 0 },
  Utilities: { category: "Utilities", budgeted: 200, activity: -150, balance: 50 }
}

const defaultProps: GroupRowProps = {
  group: mockGroup,
  month: "2026-02",
  isCollapsed: false,
  onToggle: vi.fn(),
  getCategoryRow: (catId: string) => mockCategoryRows[catId] ?? null,
  onAssign: vi.fn().mockResolvedValue(undefined),
  onAddCategory: vi.fn(),
  selectedCategoryNames: new Set<string>(),
  onRowClick: vi.fn(),
  onCheckboxChange: vi.fn(),
  onGroupCheckboxChange: vi.fn()
}

const wrap = (ui: React.ReactElement) =>
  render(
    <MantineProvider>
      <Table>
        <Table.Tbody>{ui}</Table.Tbody>
      </Table>
    </MantineProvider>
  )

describe("GroupRow", () => {
  it("renders group name", () => {
    wrap(<GroupRow {...defaultProps} />)
    expect(screen.getByText("Bills")).toBeInTheDocument()
  })

  it("renders aggregated assigned total", () => {
    wrap(<GroupRow {...defaultProps} />)
    expect(screen.getByText("$1,200.00")).toBeInTheDocument()
  })

  it("renders aggregated activity total", () => {
    wrap(<GroupRow {...defaultProps} />)
    expect(screen.getByText("-$1,150.00")).toBeInTheDocument()
  })

  it("renders aggregated balance total", () => {
    wrap(<GroupRow {...defaultProps} isCollapsed />)
    expect(screen.getByText("$50.00")).toBeInTheDocument()
  })

  it("shows category rows when not collapsed", () => {
    wrap(<GroupRow {...defaultProps} isCollapsed={false} />)
    expect(screen.getByText("Rent")).toBeInTheDocument()
    expect(screen.getByText("Utilities")).toBeInTheDocument()
  })

  it("hides category rows when collapsed", () => {
    wrap(<GroupRow {...defaultProps} isCollapsed />)
    expect(screen.queryByText("Rent")).not.toBeInTheDocument()
    expect(screen.queryByText("Utilities")).not.toBeInTheDocument()
  })

  it("calls onToggle when group row is clicked", async () => {
    const onToggle = vi.fn()
    wrap(<GroupRow {...defaultProps} onToggle={onToggle} />)
    await userEvent.click(screen.getByText("Bills"))
    expect(onToggle).toHaveBeenCalled()
  })

  it("renders add category button with proper aria label", () => {
    wrap(<GroupRow {...defaultProps} />)
    expect(screen.getByLabelText("Add category to Bills")).toBeInTheDocument()
  })

  it("calls onAddCategory when add button is clicked", async () => {
    const onAddCategory = vi.fn()
    wrap(<GroupRow {...defaultProps} onAddCategory={onAddCategory} />)
    await userEvent.click(screen.getByLabelText("Add category to Bills"))
    expect(onAddCategory).toHaveBeenCalledWith("Bills")
  })
})
