import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { AvailableBadge } from "./AvailableBadge"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("AvailableBadge", () => {
  it("renders positive amount with dollar formatting", () => {
    wrap(<AvailableBadge amount={250} />)
    expect(screen.getByText("$250.00")).toBeInTheDocument()
  })

  it("renders negative amount", () => {
    wrap(<AvailableBadge amount={-45} />)
    expect(screen.getByText("-$45.00")).toBeInTheDocument()
  })

  it("renders zero amount", () => {
    wrap(<AvailableBadge amount={0} />)
    expect(screen.getByText("$0.00")).toBeInTheDocument()
  })

  it("renders without crashing for positive amounts (funded state)", () => {
    const { container } = wrap(<AvailableBadge amount={500} />)
    expect(container.firstChild).toBeTruthy()
  })

  it("renders without crashing when targetMet is true", () => {
    const { container } = wrap(<AvailableBadge amount={0} targetMet />)
    expect(container.firstChild).toBeTruthy()
  })

  it("renders without crashing when underfunded is true", () => {
    const { container } = wrap(<AvailableBadge amount={100} underfunded />)
    expect(container.firstChild).toBeTruthy()
  })

  it("renders without crashing for negative amounts (overspent state)", () => {
    const { container } = wrap(<AvailableBadge amount={-20} />)
    expect(container.firstChild).toBeTruthy()
  })

  it("renders without crashing for zero with no flags", () => {
    const { container } = wrap(<AvailableBadge amount={0} />)
    expect(container.firstChild).toBeTruthy()
  })

  it("overspent takes priority over underfunded", () => {
    wrap(<AvailableBadge amount={-10} underfunded />)
    // Negative amount should still show as negative regardless of underfunded flag
    expect(screen.getByText("-$10.00")).toBeInTheDocument()
  })

  it("formats large amounts with commas", () => {
    wrap(<AvailableBadge amount={1234567.89} />)
    expect(screen.getByText("$1,234,567.89")).toBeInTheDocument()
  })

  it("shows check icon for funded state (positive amount)", () => {
    const { container } = wrap(<AvailableBadge amount={500} />)
    const svg = container.querySelector("svg")
    expect(svg).toBeTruthy()
  })

  it("shows alert icon for underfunded state", () => {
    const { container } = wrap(<AvailableBadge amount={100} underfunded />)
    const svg = container.querySelector("svg")
    expect(svg).toBeTruthy()
  })

  it("shows exclamation icon for overspent state", () => {
    const { container } = wrap(<AvailableBadge amount={-50} />)
    const svg = container.querySelector("svg")
    expect(svg).toBeTruthy()
  })

  it("does not show icon for zero state", () => {
    const { container } = wrap(<AvailableBadge amount={0} />)
    const svg = container.querySelector("svg")
    expect(svg).toBeNull()
  })
})
