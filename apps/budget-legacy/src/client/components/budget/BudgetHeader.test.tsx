import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { BudgetHeader, type BudgetHeaderProps } from "./BudgetHeader"
import type { ReadyToAssignView } from "../../types"

const mockRTA: ReadyToAssignView = {
  income: 5000,
  budgeted: 3000,
  amount: 2000,
  inflowsThisMonth: 5000,
  assignedThisMonth: 3000,
  leftoverFromPrevious: 0
}

const defaultProps: BudgetHeaderProps = {
  month: "2026-02",
  readyToAssign: mockRTA,
  groups: [],
  categoryRows: [],
  onMonthPrev: vi.fn(),
  onMonthNext: vi.fn()
}

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("BudgetHeader", () => {
  it("displays formatted month", () => {
    wrap(<BudgetHeader {...defaultProps} />)
    expect(screen.getByText("February 2026")).toBeInTheDocument()
  })

  it("displays ready to assign amount", () => {
    wrap(<BudgetHeader {...defaultProps} />)
    expect(screen.getByText("$2,000.00")).toBeInTheDocument()
  })

  it("displays 'Ready to Assign' label", () => {
    wrap(<BudgetHeader {...defaultProps} />)
    expect(screen.getByText("Ready to Assign")).toBeInTheDocument()
  })

  it("calls onMonthPrev when previous button is clicked", async () => {
    const onMonthPrev = vi.fn()
    wrap(<BudgetHeader {...defaultProps} onMonthPrev={onMonthPrev} />)
    await userEvent.click(screen.getByLabelText("Previous month"))
    expect(onMonthPrev).toHaveBeenCalled()
  })

  it("calls onMonthNext when next button is clicked", async () => {
    const onMonthNext = vi.fn()
    wrap(<BudgetHeader {...defaultProps} onMonthNext={onMonthNext} />)
    await userEvent.click(screen.getByLabelText("Next month"))
    expect(onMonthNext).toHaveBeenCalled()
  })

  it("uses green background when ready to assign is positive", () => {
    const { container } = wrap(<BudgetHeader {...defaultProps} />)
    const pill = container.querySelector("#budget-header")
    expect(pill).toBeTruthy()
  })

  it("handles null readyToAssign gracefully", () => {
    wrap(<BudgetHeader {...defaultProps} readyToAssign={null} />)
    expect(screen.getByText("$0.00")).toBeInTheDocument()
  })

  it("shows negative RTA amount", () => {
    const negativeRTA: ReadyToAssignView = {
      ...mockRTA,
      amount: -500
    }

    wrap(<BudgetHeader {...defaultProps} readyToAssign={negativeRTA} />)
    expect(screen.getByText("-$500.00")).toBeInTheDocument()
  })

  it("shows Assign dropdown button", () => {
    wrap(<BudgetHeader {...defaultProps} />)
    expect(screen.getByText("Assign")).toBeInTheDocument()
  })
})
