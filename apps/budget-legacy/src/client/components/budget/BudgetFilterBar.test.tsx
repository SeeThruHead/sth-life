import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { BudgetFilterBar, BudgetQuickFilters, BudgetCategoryFilterBar } from "./BudgetFilterBar"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const defaultProps = {
  filter: "all",
  onFilterChange: vi.fn(),
  searchQuery: "",
  onSearchChange: vi.fn(),
  onAddGroup: vi.fn()
}

describe("BudgetQuickFilters", () => {
  it("renders base filter buttons without overspent when count is 0", () => {
    wrap(<BudgetQuickFilters filter="all" onFilterChange={vi.fn()} overspentCount={0} />)
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Underfunded" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Money Available" })).toBeInTheDocument()
    expect(screen.queryByText(/Overspent/)).not.toBeInTheDocument()
  })

  it("renders base filter buttons without overspent when count is undefined", () => {
    wrap(<BudgetQuickFilters filter="all" onFilterChange={vi.fn()} />)
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Underfunded" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Money Available" })).toBeInTheDocument()
    expect(screen.queryByText(/Overspent/)).not.toBeInTheDocument()
  })

  it("shows overspent button with count when overspentCount > 0", () => {
    wrap(<BudgetQuickFilters filter="all" onFilterChange={vi.fn()} overspentCount={3} />)
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Underfunded" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Money Available" })).toBeInTheDocument()
    expect(screen.getByText(/3 Overspent/)).toBeInTheDocument()
  })

  it("shows '1 Overspent' when overspentCount=1", () => {
    wrap(<BudgetQuickFilters filter="all" onFilterChange={vi.fn()} overspentCount={1} />)
    expect(screen.getByText(/1 Overspent/)).toBeInTheDocument()
  })

  it("clicking All button calls onFilterChange with 'all'", async () => {
    const onFilterChange = vi.fn()
    wrap(<BudgetQuickFilters filter="underfunded" onFilterChange={onFilterChange} />)
    await userEvent.click(screen.getByRole("button", { name: "All" }))
    expect(onFilterChange).toHaveBeenCalledWith("all")
  })

  it("clicking Underfunded button calls onFilterChange with 'underfunded'", async () => {
    const onFilterChange = vi.fn()
    wrap(<BudgetQuickFilters filter="all" onFilterChange={onFilterChange} />)
    await userEvent.click(screen.getByRole("button", { name: "Underfunded" }))
    expect(onFilterChange).toHaveBeenCalledWith("underfunded")
  })

  it("clicking Money Available button calls onFilterChange with 'money-available'", async () => {
    const onFilterChange = vi.fn()
    wrap(<BudgetQuickFilters filter="all" onFilterChange={onFilterChange} />)
    await userEvent.click(screen.getByRole("button", { name: "Money Available" }))
    expect(onFilterChange).toHaveBeenCalledWith("money-available")
  })

  it("clicking overspent button calls onFilterChange with 'overspent'", async () => {
    const onFilterChange = vi.fn()
    wrap(<BudgetQuickFilters filter="all" onFilterChange={onFilterChange} overspentCount={2} />)
    await userEvent.click(screen.getByText(/2 Overspent/))
    expect(onFilterChange).toHaveBeenCalledWith("overspent")
  })
})

describe("BudgetCategoryFilterBar", () => {
  it("renders the search input with placeholder", () => {
    wrap(<BudgetCategoryFilterBar searchQuery="" onSearchChange={vi.fn()} onAddGroup={vi.fn()} />)
    expect(screen.getByPlaceholderText("Filter categories...")).toBeInTheDocument()
  })

  it("calls onSearchChange when typing in search", async () => {
    const onSearchChange = vi.fn()
    wrap(<BudgetCategoryFilterBar searchQuery="" onSearchChange={onSearchChange} onAddGroup={vi.fn()} />)
    const input = screen.getByPlaceholderText("Filter categories...")
    await userEvent.type(input, "g")
    expect(onSearchChange).toHaveBeenCalled()
  })

  it("renders add group button", () => {
    wrap(<BudgetCategoryFilterBar searchQuery="" onSearchChange={vi.fn()} onAddGroup={vi.fn()} />)
    expect(screen.getByText("Category Group")).toBeInTheDocument()
  })

  it("calls onAddGroup when add group button is clicked", async () => {
    const onAddGroup = vi.fn()
    wrap(<BudgetCategoryFilterBar searchQuery="" onSearchChange={vi.fn()} onAddGroup={onAddGroup} />)
    await userEvent.click(screen.getByText("Category Group"))
    expect(onAddGroup).toHaveBeenCalled()
  })

  it("shows undo/redo buttons when handlers are provided", () => {
    const { container } = wrap(
      <BudgetCategoryFilterBar
        searchQuery=""
        onSearchChange={vi.fn()}
        onAddGroup={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        canUndo={true}
        canRedo={false}
      />
    )

    const actionButtons = container.querySelectorAll(".mantine-ActionIcon-root")
    expect(actionButtons.length).toBe(2)
  })

  it("does not show undo/redo buttons when handlers are not provided", () => {
    const { container } = wrap(<BudgetCategoryFilterBar searchQuery="" onSearchChange={vi.fn()} onAddGroup={vi.fn()} />)
    const actionButtons = container.querySelectorAll(".mantine-ActionIcon-root")
    expect(actionButtons.length).toBe(0)
  })

  it("displays the current search query value", () => {
    wrap(<BudgetCategoryFilterBar searchQuery="groceries" onSearchChange={vi.fn()} onAddGroup={vi.fn()} />)
    const input = screen.getByPlaceholderText("Filter categories...") as HTMLInputElement
    expect(input.value).toBe("groceries")
  })
})

describe("BudgetFilterBar (combined, backward compat)", () => {
  it("renders base filter buttons (no overspent by default)", () => {
    wrap(<BudgetFilterBar {...defaultProps} />)
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Underfunded" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Money Available" })).toBeInTheDocument()
    expect(screen.queryByText(/Overspent/)).not.toBeInTheDocument()
  })

  it("renders the search input with placeholder", () => {
    wrap(<BudgetFilterBar {...defaultProps} />)
    expect(screen.getByPlaceholderText("Filter categories...")).toBeInTheDocument()
  })

  it("calls onSearchChange when typing in search", async () => {
    const onSearchChange = vi.fn()
    wrap(<BudgetFilterBar {...defaultProps} onSearchChange={onSearchChange} />)
    const input = screen.getByPlaceholderText("Filter categories...")
    await userEvent.type(input, "g")
    expect(onSearchChange).toHaveBeenCalled()
  })

  it("renders add group button", () => {
    wrap(<BudgetFilterBar {...defaultProps} />)
    expect(screen.getByText("Category Group")).toBeInTheDocument()
  })

  it("calls onAddGroup when add group button is clicked", async () => {
    const onAddGroup = vi.fn()
    wrap(<BudgetFilterBar {...defaultProps} onAddGroup={onAddGroup} />)
    await userEvent.click(screen.getByText("Category Group"))
    expect(onAddGroup).toHaveBeenCalled()
  })

  it("shows undo/redo buttons when handlers are provided", () => {
    const { container } = wrap(
      <BudgetFilterBar {...defaultProps} onUndo={vi.fn()} onRedo={vi.fn()} canUndo={true} canRedo={false} />
    )

    const actionButtons = container.querySelectorAll(".mantine-ActionIcon-root")
    expect(actionButtons.length).toBe(2)
  })

  it("does not show undo/redo buttons when handlers are not provided", () => {
    const { container } = wrap(<BudgetFilterBar {...defaultProps} />)
    const actionButtons = container.querySelectorAll(".mantine-ActionIcon-root")
    expect(actionButtons.length).toBe(0)
  })

  it("displays the current search query value", () => {
    wrap(<BudgetFilterBar {...defaultProps} searchQuery="groceries" />)
    const input = screen.getByPlaceholderText("Filter categories...") as HTMLInputElement
    expect(input.value).toBe("groceries")
  })
})
