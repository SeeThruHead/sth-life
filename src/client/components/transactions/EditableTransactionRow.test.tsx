import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { EditableTransactionRow } from "./EditableTransactionRow"
import { TRANSACTION_GRID_COLUMNS } from "./TransactionTableLayout"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const baseProps = {
  date: "2024-01-15",
  payee: "Grocery Store",
  category: "cat-1",
  memo: "Weekly groceries",
  outflow: 85.42,
  inflow: 0,
  categoryOptions: [
    {
      group: "Monthly Bills",
      items: [
        { value: "cat-1", label: "Groceries" },
        { value: "cat-2", label: "Rent" }
      ]
    }
  ],
  payeeNames: ["Grocery Store", "Coffee Shop"],
  transferAccounts: [],
  gridColumns: TRANSACTION_GRID_COLUMNS,
  onSave: vi.fn(),
  onCancel: vi.fn()
}

describe("EditableTransactionRow", () => {
  it("renders the date picker input", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    // DatePickerInput renders as a button with the date value displayed as text
    expect(screen.getByText("2024-01-15")).toBeInTheDocument()
  })

  it("renders the payee autocomplete with initial value", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    const payeeInput = screen.getByPlaceholderText("Payee") as HTMLInputElement
    expect(payeeInput.value).toBe("Grocery Store")
  })

  it("renders the memo input with initial value", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    const memoInput = screen.getByPlaceholderText("Memo") as HTMLInputElement
    expect(memoInput.value).toBe("Weekly groceries")
  })

  it("renders the outflow input with initial value", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    const outflowInput = screen.getByLabelText("Outflow") as HTMLInputElement
    expect(outflowInput.value).toBe("$85.42")
  })

  it("renders the inflow input showing $0.00 when inflow is 0", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    const inflowInput = screen.getByLabelText("Inflow") as HTMLInputElement
    expect(inflowInput.value).toBe("$0.00")
  })

  it("renders Cancel button", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    expect(screen.getByText("Cancel")).toBeInTheDocument()
  })

  it("renders Save button", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    expect(screen.getByText("Save")).toBeInTheDocument()
  })

  it("calls onCancel when Cancel is clicked", () => {
    const onCancel = vi.fn()
    wrap(<EditableTransactionRow {...baseProps} onCancel={onCancel} />)
    fireEvent.click(screen.getByText("Cancel"))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it("calls onSave when Save is clicked", () => {
    const onSave = vi.fn()
    wrap(<EditableTransactionRow {...baseProps} onSave={onSave} />)
    fireEvent.click(screen.getByText("Save"))
    expect(onSave).toHaveBeenCalledOnce()
  })

  it("renders 'Save and add another' button when onSaveAndAdd is provided", () => {
    wrap(<EditableTransactionRow {...baseProps} onSaveAndAdd={vi.fn()} />)
    expect(screen.getByText("Save and add another")).toBeInTheDocument()
  })

  it("does not render 'Save and add another' button when onSaveAndAdd is not provided", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    expect(screen.queryByText("Save and add another")).toBeNull()
  })

  it("renders the category select", () => {
    wrap(<EditableTransactionRow {...baseProps} />)
    expect(screen.getByPlaceholderText("Category")).toBeInTheDocument()
  })

  it("supports +/- relative input on outflow MoneyInput", async () => {
    const onSave = vi.fn()
    wrap(<EditableTransactionRow {...baseProps} outflow={85.42} onSave={onSave} />)

    const outflowInput = screen.getByLabelText("Outflow") as HTMLInputElement
    expect(outflowInput.value).toBe("$85.42")

    // Click to enter edit mode
    fireEvent.click(outflowInput)

    // Wait for edit mode (MoneyInput swaps to editable input)
    await waitFor(() => {
      const input = screen.getByLabelText("Outflow") as HTMLInputElement
      expect(input.readOnly).toBe(false)
    })

    const editInput = screen.getByLabelText("Outflow") as HTMLInputElement
    fireEvent.change(editInput, { target: { value: "+10" } })
    fireEvent.keyDown(editInput, { key: "Enter" })

    fireEvent.click(screen.getByText("Save"))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ outflow: 95.42 }))
  })

  it("renders checkbox when provided", () => {
    wrap(<EditableTransactionRow {...baseProps} checkbox={<input type="checkbox" data-testid="custom-checkbox" />} />)
    expect(screen.getByTestId("custom-checkbox")).toBeInTheDocument()
  })
})
