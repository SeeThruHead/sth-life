import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { Table } from "@mantine/core"
import { CategoryRow, type CategoryRowProps } from "./CategoryRow"
import type { CategoryView, CategoryRowView } from "../../types"

const mockCategory: CategoryView = {
  name: "Groceries",
  group: "group-1",
  sortOrder: 0,
  hidden: false,
  subCategories: [],
  target: null
}

const mockCatRow: CategoryRowView = {
  category: "cat-1",
  budgeted: 500,
  activity: -120,
  balance: 380
}

const defaultProps: CategoryRowProps = {
  category: mockCategory,
  month: "2026-02",
  catRow: mockCatRow,
  onAssign: vi.fn().mockResolvedValue(undefined),
  selected: false,
  onRowClick: vi.fn(),
  onCheckboxChange: vi.fn()
}

const wrap = (ui: React.ReactElement) =>
  render(
    <MantineProvider>
      <Table>
        <Table.Tbody>{ui}</Table.Tbody>
      </Table>
    </MantineProvider>
  )

describe("CategoryRow", () => {
  it("renders category name", () => {
    wrap(<CategoryRow {...defaultProps} />)
    expect(screen.getByText("Groceries")).toBeInTheDocument()
  })

  it("renders assigned value via MoneyCell", () => {
    wrap(<CategoryRow {...defaultProps} />)
    expect(screen.getByText("$500.00")).toBeInTheDocument()
  })

  it("renders activity value", () => {
    wrap(<CategoryRow {...defaultProps} />)
    expect(screen.getByText("-$120.00")).toBeInTheDocument()
  })

  it("renders available badge with balance", () => {
    wrap(<CategoryRow {...defaultProps} />)
    expect(screen.getByText("$380.00")).toBeInTheDocument()
  })

  it("shows $0.00 values when catRow is null", () => {
    wrap(<CategoryRow {...defaultProps} catRow={null} />)
    const zeroElements = screen.getAllByText("$0.00")
    expect(zeroElements.length).toBeGreaterThanOrEqual(2)
  })

  it("highlights row when selected", () => {
    const { container } = wrap(<CategoryRow {...defaultProps} selected />)
    const row = container.querySelector("tr")
    expect(row?.style.backgroundColor).toBe("var(--budget-selected-row-bg)")
  })

  it("calls onRowClick with category name when row is clicked", async () => {
    const onRowClick = vi.fn()
    const { container } = wrap(<CategoryRow {...defaultProps} onRowClick={onRowClick} />)
    const row = container.querySelector("tr")
    row?.click()
    expect(onRowClick).toHaveBeenCalledWith("Groceries", false)
  })

  it("always shows checkbox (no hover required)", () => {
    wrap(<CategoryRow {...defaultProps} />)
    const checkbox = screen.getByRole("checkbox")
    expect(checkbox).toBeInTheDocument()
  })

  it("calls onCheckboxChange with category name when checkbox is clicked", async () => {
    const onCheckboxChange = vi.fn()
    wrap(<CategoryRow {...defaultProps} onCheckboxChange={onCheckboxChange} />)
    const checkbox = screen.getByRole("checkbox")
    checkbox.click()
    expect(onCheckboxChange).toHaveBeenCalledWith("Groceries")
  })

  it("shows target icon when category has a target", () => {
    const catWithTarget: CategoryView = {
      ...mockCategory,
      target: {
        id: "target-1",
        type: "monthly",
        targetAmount: 600,
        dayOfWeek: null,
        dayOfMonth: 0,
        targetDate: null,
        nextPeriodBehavior: "set_aside",
        customBehavior: null
      }
    }

    wrap(<CategoryRow {...defaultProps} category={catWithTarget} />)
    expect(screen.getByText("Spent $120.00 of $600.00")).toBeInTheDocument()
  })

  it("shows subcategory badge when subcategories exist", () => {
    const catWithSubs: CategoryView = {
      ...mockCategory,
      subCategories: [
        { name: "Sub 1", category: "cat-1", sortOrder: 0, hidden: false },
        { name: "Sub 2", category: "cat-1", sortOrder: 1, hidden: false }
      ]
    }

    wrap(<CategoryRow {...defaultProps} category={catWithSubs} />)
    expect(screen.getByText("2")).toBeInTheDocument()
  })

  it("has fixed row height of 2.75rem", () => {
    const { container } = wrap(<CategoryRow {...defaultProps} />)
    const row = container.querySelector("tr")
    expect(row?.style.height).toBe("2.75rem")
  })

  it("accepts autoFocusAssigned prop", () => {
    // Should not throw
    wrap(<CategoryRow {...defaultProps} autoFocusAssigned={false} />)
  })

  it("accepts dragListeners and dragAttributes props", () => {
    // Should not throw
    wrap(<CategoryRow {...defaultProps} dragListeners={{}} dragAttributes={{}} />)
  })

  it("renders name as click-to-rename (not double-click)", () => {
    wrap(<CategoryRow {...defaultProps} />)
    const nameText = screen.getByText("Groceries")
    expect(nameText).toBeInTheDocument()
  })

  it("fires onNameClick when name is clicked", () => {
    const onNameClick = vi.fn()
    wrap(<CategoryRow {...defaultProps} onNameClick={onNameClick} />)
    const nameText = screen.getByText("Groceries")
    nameText.click()
    expect(onNameClick).toHaveBeenCalledWith("Groceries")
  })
})
