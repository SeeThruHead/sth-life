import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { TransactionToolbar } from "./TransactionToolbar"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const baseProps = {
  accountName: "Checking",
  search: "",
  onSearchChange: vi.fn(),
  onAddTransaction: vi.fn()
}

describe("TransactionToolbar", () => {
  it("renders the search input with account name in placeholder", () => {
    wrap(<TransactionToolbar {...baseProps} />)
    expect(screen.getByPlaceholderText("Search Checking...")).toBeInTheDocument()
  })

  it("renders the Add Transaction button", () => {
    wrap(<TransactionToolbar {...baseProps} />)
    expect(screen.getByText("Add Transaction")).toBeInTheDocument()
  })

  it("calls onAddTransaction when Add button is clicked", () => {
    const onAdd = vi.fn()
    wrap(<TransactionToolbar {...baseProps} onAddTransaction={onAdd} />)
    fireEvent.click(screen.getByText("Add Transaction"))
    expect(onAdd).toHaveBeenCalledOnce()
  })

  it("hides Add button when hideAddButton is true", () => {
    wrap(<TransactionToolbar {...baseProps} hideAddButton />)
    expect(screen.queryByText("Add Transaction")).toBeNull()
  })

  it("calls onSearchChange when typing in search input", () => {
    const onSearch = vi.fn()
    wrap(<TransactionToolbar {...baseProps} onSearchChange={onSearch} />)
    fireEvent.change(screen.getByPlaceholderText("Search Checking..."), {
      target: { value: "grocery" }
    })
    expect(onSearch).toHaveBeenCalledWith("grocery")
  })

  it("displays the current search value", () => {
    wrap(<TransactionToolbar {...baseProps} search="coffee" />)
    const input = screen.getByPlaceholderText("Search Checking...") as HTMLInputElement
    expect(input.value).toBe("coffee")
  })

  it("renders undo button when onUndo is provided", () => {
    wrap(<TransactionToolbar {...baseProps} onUndo={() => {}} canUndo />)
    // Undo button exists (ActionIcon with the back arrow icon)
    const buttons = screen.getAllByRole("button")
    expect(buttons.length).toBeGreaterThanOrEqual(2)
  })

  it("renders redo button when onRedo is provided", () => {
    wrap(<TransactionToolbar {...baseProps} onRedo={() => {}} canRedo />)
    const buttons = screen.getAllByRole("button")
    expect(buttons.length).toBeGreaterThanOrEqual(2)
  })
})
