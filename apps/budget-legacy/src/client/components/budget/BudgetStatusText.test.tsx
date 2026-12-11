import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { BudgetStatusText } from "./BudgetStatusText"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("BudgetStatusText", () => {
  it("returns null when no target", () => {
    const { container } = wrap(
      <BudgetStatusText spent={50} available={100} assigned={150} targetAmount={null} targetDate={null} />
    )

    expect(container.querySelector("span")).toBeNull()
  })

  it("shows 'Overspent X of Y' when available < 0 and spent > assigned", () => {
    wrap(<BudgetStatusText spent={200} available={-50} assigned={150} targetAmount={null} targetDate={null} />)
    expect(screen.getByText("Overspent $200.00 of $150.00")).toBeInTheDocument()
  })

  it("shows 'Overspent X of Y' when overspent with a target", () => {
    wrap(<BudgetStatusText spent={400} available={-100} assigned={300} targetAmount={300} targetDate="2026-02-28" />)
    expect(screen.getByText("Overspent $400.00 of $300.00")).toBeInTheDocument()
  })

  it("shows 'Spent X of Y' when funded and partially spent", () => {
    wrap(<BudgetStatusText spent={100} available={200} assigned={300} targetAmount={300} targetDate="2026-02-28" />)
    expect(screen.getByText("Spent $100.00 of $300.00")).toBeInTheDocument()
  })

  it("shows 'Fully Spent' when funded and fully spent", () => {
    wrap(<BudgetStatusText spent={300} available={0} assigned={300} targetAmount={300} targetDate="2026-02-28" />)
    expect(screen.getByText("Fully Spent")).toBeInTheDocument()
  })

  it("shows 'Funded' when funded and nothing spent", () => {
    wrap(<BudgetStatusText spent={0} available={300} assigned={300} targetAmount={300} targetDate="2026-02-28" />)
    expect(screen.getByText("Funded")).toBeInTheDocument()
  })

  it("shows 'X more needed by Mon DD' when underfunded", () => {
    wrap(<BudgetStatusText spent={50} available={-65} assigned={235} targetAmount={300} targetDate="2026-02-28" />)
    expect(screen.getByText("$65.00 more needed by Feb 28")).toBeInTheDocument()
  })

  it("shows 'X more needed' without date when targetDate is null", () => {
    wrap(<BudgetStatusText spent={0} available={-100} assigned={400} targetAmount={500} targetDate={null} />)
    expect(screen.getByText("$100.00 more needed")).toBeInTheDocument()
  })
})
