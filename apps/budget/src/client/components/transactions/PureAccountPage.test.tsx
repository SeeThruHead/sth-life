import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { PureAccountPage } from "./PureAccountPage"
import type { TransactionView, AccountView } from "../../types"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const mockAccount: AccountView = {
  id: "acc-1",
  name: "My Checking",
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
    amount: -50,
    memo: "Test transaction",
    payeeId: "p-1",
    payeeName: "Test Payee",
    category: "cat-1",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  }
]

const baseProps = {
  account: mockAccount,
  transactions: mockTransactions,
  accounts: [{ id: "acc-1", name: "My Checking" }],
  categoryOptions: [
    {
      group: "Monthly Bills",
      items: [{ value: "cat-1", label: "Groceries" }]
    }
  ]
}

describe("PureAccountPage", () => {
  it("renders the account header with account name", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByText("My Checking")).toBeInTheDocument()
  })

  it("renders the transaction toolbar with search input", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByPlaceholderText("Search My Checking...")).toBeInTheDocument()
  })

  it("renders the Add Transaction button", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByText("Add Transaction")).toBeInTheDocument()
  })

  it("renders transaction data", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByText("Test Payee")).toBeInTheDocument()
  })

  it("renders balance information", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByText("$1,200.00")).toBeInTheDocument()
    expect(screen.getByText("$300.00")).toBeInTheDocument()
    expect(screen.getByText("$1,500.00")).toBeInTheDocument()
  })

  it("renders column headers", () => {
    wrap(<PureAccountPage {...baseProps} />)
    expect(screen.getByText("DATE")).toBeInTheDocument()
    expect(screen.getByText("PAYEE")).toBeInTheDocument()
  })

  it("renders empty state when no transactions", () => {
    wrap(<PureAccountPage {...baseProps} transactions={[]} />)
    expect(screen.getByText("No transactions yet.")).toBeInTheDocument()
  })
})
