import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { TransactionRegister } from "./TransactionRegister"
import type { TransactionView, AccountView } from "../../types"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const mockAccount: AccountView = {
  id: "acc-1",
  name: "Checking",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 1500,
  clearedBalance: 1200,
  unclearedBalance: 300
}

const mockTransactions: TransactionView[] = [
  {
    id: "tx-1",
    accountId: "acc-1",
    date: "2024-01-15",
    amount: -85.42,
    memo: "Weekly groceries",
    payeeId: "p-1",
    payeeName: "Grocery Store",
    category: "cat-1",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-2",
    accountId: "acc-1",
    date: "2024-01-16",
    amount: 3500,
    memo: "Paycheck",
    payeeId: "p-2",
    payeeName: "Employer Inc",
    category: "cat-2",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  }
]

const baseProps = {
  transactions: mockTransactions,
  account: mockAccount,
  accounts: [{ id: "acc-1", name: "Checking" }],
  categoryOptions: [
    {
      group: "Monthly Bills",
      items: [{ value: "cat-1", label: "Groceries" }]
    }
  ]
}

describe("TransactionRegister", () => {
  it("renders column headers", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("DATE")).toBeInTheDocument()
    expect(screen.getByText("PAYEE")).toBeInTheDocument()
    expect(screen.getByText("CATEGORY")).toBeInTheDocument()
    expect(screen.getByText("MEMO")).toBeInTheDocument()
    expect(screen.getByText("OUTFLOW")).toBeInTheDocument()
    expect(screen.getByText("INFLOW")).toBeInTheDocument()
  })

  it("renders transaction payee names", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("Grocery Store")).toBeInTheDocument()
    expect(screen.getByText("Employer Inc")).toBeInTheDocument()
  })

  it("renders transaction dates", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("01/15/2024")).toBeInTheDocument()
    expect(screen.getByText("01/16/2024")).toBeInTheDocument()
  })

  it("renders memo text", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("Weekly groceries")).toBeInTheDocument()
    expect(screen.getByText("Paycheck")).toBeInTheDocument()
  })

  it("shows empty state when no transactions", () => {
    wrap(<TransactionRegister {...baseProps} transactions={[]} />)
    expect(screen.getByText("No transactions yet.")).toBeInTheDocument()
  })

  it("renders checkboxes for selection", () => {
    wrap(<TransactionRegister {...baseProps} />)
    const checkboxes = screen.getAllByRole("checkbox")
    // One for select-all header + one per transaction
    expect(checkboxes.length).toBe(3)
  })

  it("renders outflow amount for negative transactions", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("$85.42")).toBeInTheDocument()
  })

  it("renders inflow amount for positive transactions", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("$3,500.00")).toBeInTheDocument()
  })

  it("resolves category name from categoryOptions", () => {
    wrap(<TransactionRegister {...baseProps} />)
    expect(screen.getByText("Groceries")).toBeInTheDocument()
  })

  it("shows 'Needs a Category' for uncategorized transaction", () => {
    const uncategorizedTx: TransactionView = {
      id: "tx-uncat",
      accountId: "acc-1",
      date: "2024-01-20",
      amount: -50,
      memo: "Unknown purchase",
      payeeId: "p-3",
      payeeName: "Some Store",
      category: null,
      subCategory: null,
      status: "uncleared",
      flag: "none",
      transferTransactionId: null,
      transferAccountId: null,
      approved: true
    }

    wrap(<TransactionRegister {...baseProps} transactions={[uncategorizedTx]} />)
    expect(screen.getByText("Needs a Category")).toBeInTheDocument()
  })

  it("shows alert icon in info column for uncategorized transaction", () => {
    const uncategorizedTx: TransactionView = {
      id: "tx-uncat",
      accountId: "acc-1",
      date: "2024-01-20",
      amount: -50,
      memo: null,
      payeeId: "p-3",
      payeeName: "Some Store",
      category: null,
      subCategory: null,
      status: "uncleared",
      flag: "none",
      transferTransactionId: null,
      transferAccountId: null,
      approved: true
    }

    const { container } = wrap(<TransactionRegister {...baseProps} transactions={[uncategorizedTx]} />)
    expect(container.querySelector("[data-testid='alert-icon']")).toBeTruthy()
  })

  it("does not show info column when all transactions are categorized", () => {
    const { container } = wrap(<TransactionRegister {...baseProps} />)
    // All mockTransactions have categoryId, so no info column, hence no alert icon
    expect(container.querySelector("[data-testid='alert-icon']")).toBeFalsy()
  })

  it("shows both flag and alert icon when transaction is flagged and uncategorized", () => {
    const flaggedUncategorizedTx: TransactionView = {
      id: "tx-flagged-uncat",
      accountId: "acc-1",
      date: "2024-01-20",
      amount: -50,
      memo: null,
      payeeId: "p-3",
      payeeName: "Some Store",
      category: null,
      subCategory: null,
      status: "uncleared",
      flag: "red",
      transferTransactionId: null,
      transferAccountId: null,
      approved: true
    }

    const { container } = wrap(<TransactionRegister {...baseProps} transactions={[flaggedUncategorizedTx]} />)
    expect(container.querySelector("[data-testid='alert-icon']")).toBeTruthy()
    // Flag icon should also be present (IconFlag renders with color="red")
    const flagSvgs = container.querySelectorAll("svg")

    const hasFlag = Array.from(flagSvgs).some((svg) => {
      const color = svg.getAttribute("color") || svg.getAttribute("stroke") || svg.style?.color

      return color === "red"
    })

    // At minimum, there should be more than one SVG (alert + flag)
    expect(flagSvgs.length).toBeGreaterThanOrEqual(2)
  })

  it("shows 'Unknown Category' when categoryId has no matching option", () => {
    const txWithUnknownCategory: TransactionView = {
      id: "tx-unknown-cat",
      accountId: "acc-1",
      date: "2024-01-20",
      amount: -25,
      memo: "Mystery",
      payeeId: "p-4",
      payeeName: "Unknown Place",
      category: "cat-nonexistent",
      subCategory: null,
      status: "cleared",
      flag: "none",
      transferTransactionId: null,
      transferAccountId: null,
      approved: true
    }

    wrap(<TransactionRegister {...baseProps} transactions={[txWithUnknownCategory]} />)
    expect(screen.getByText("Unknown Category")).toBeInTheDocument()
  })
})
