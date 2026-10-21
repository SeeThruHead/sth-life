import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { DateRangePicker } from "./DateRangePicker"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("DateRangePicker", () => {
  it("renders with null values", () => {
    wrap(<DateRangePicker value={[null, null]} onChange={() => {}} />)
    expect(screen.getByText("Select date range")).toBeDefined()
  })

  it("renders with pre-filled dates", () => {
    wrap(<DateRangePicker value={["2025-01-15", "2025-02-15"]} onChange={() => {}} />)
    expect(screen.getByText("2025-01-15 – 2025-02-15")).toBeDefined()
  })

  it("accepts placeholder prop", () => {
    wrap(<DateRangePicker value={[null, null]} onChange={() => {}} placeholder="Pick a range" />)
    expect(screen.getByText("Pick a range")).toBeDefined()
  })

  it("accepts label prop", () => {
    wrap(<DateRangePicker value={[null, null]} onChange={() => {}} label="Date Range" />)
    expect(screen.getByText("Date Range")).toBeDefined()
  })

  it("accepts size prop", () => {
    const { container } = wrap(<DateRangePicker value={[null, null]} onChange={() => {}} size="lg" />)
    expect(container.querySelector("[data-size='lg']")).toBeDefined()
  })
})
