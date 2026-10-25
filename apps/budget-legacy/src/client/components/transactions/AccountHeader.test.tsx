import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { AccountHeader } from "./AccountHeader"
import type { AccountView } from "../../types"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const mockAccount: AccountView = {
  id: "acc-1",
  name: "My Checking",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 1500.5,
  clearedBalance: 1200.0,
  unclearedBalance: 300.5
}

describe("AccountHeader", () => {
  it("renders the account name", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("My Checking")).toBeInTheDocument()
  })

  it("renders the cleared balance", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("$1,200.00")).toBeInTheDocument()
  })

  it("renders the uncleared balance", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("$300.50")).toBeInTheDocument()
  })

  it("renders the working balance", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("$1,500.50")).toBeInTheDocument()
  })

  it("renders 'Cleared' label", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("Cleared")).toBeInTheDocument()
  })

  it("renders 'Uncleared' label", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("Uncleared")).toBeInTheDocument()
  })

  it("renders 'Working Balance' label", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.getByText("Working Balance")).toBeInTheDocument()
  })

  it("renders Reconcile button when onReconcile is provided", () => {
    wrap(<AccountHeader account={mockAccount} onReconcile={() => {}} />)
    expect(screen.getByText("Reconcile")).toBeInTheDocument()
  })

  it("does not render Reconcile button when onReconcile is not provided", () => {
    wrap(<AccountHeader account={mockAccount} />)
    expect(screen.queryByText("Reconcile")).toBeNull()
  })

  it("calls onReconcile when Reconcile button is clicked", () => {
    const onReconcile = vi.fn()
    wrap(<AccountHeader account={mockAccount} onReconcile={onReconcile} />)
    fireEvent.click(screen.getByText("Reconcile"))
    expect(onReconcile).toHaveBeenCalledOnce()
  })
})
