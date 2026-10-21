import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { PureSidebar } from "./PureSidebar"
import type { AccountView } from "../../types"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const mockAccounts: AccountView[] = [
  {
    id: "acc-1",
    name: "Main Checking",
    type: "checking",
    closed: false,
    sortOrder: 0,
    note: null,
    balance: 4521.33,
    clearedBalance: 4200.0,
    unclearedBalance: 321.33
  },
  {
    id: "acc-2",
    name: "Savings",
    type: "savings",
    closed: false,
    sortOrder: 1,
    note: null,
    balance: 12000.0,
    clearedBalance: 12000.0,
    unclearedBalance: 0
  }
]

describe("PureSidebar", () => {
  it("renders the budget name", () => {
    wrap(
      <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={() => {}} />
    )
    expect(screen.getByText("My Budget")).toBeInTheDocument()
  })

  it("renders the Budget and All Accounts navigation links", () => {
    wrap(
      <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={() => {}} />
    )
    expect(screen.getByText("Budget")).toBeInTheDocument()
    expect(screen.getByText("All Accounts")).toBeInTheDocument()
  })

  it("renders accounts in the CASH group", () => {
    wrap(
      <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={() => {}} />
    )
    expect(screen.getByText("Main Checking")).toBeInTheDocument()
    expect(screen.getByText("Savings")).toBeInTheDocument()
  })

  it("renders the Add Account button", () => {
    wrap(
      <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={() => {}} />
    )
    expect(screen.getByText("Add Account")).toBeInTheDocument()
  })

  it("calls onAddAccountClick when Add Account is clicked", async () => {
    const onAddAccountClick = vi.fn()
    wrap(
      <PureSidebar
        budgetName="My Budget"
        accounts={mockAccounts}
        activePath="/budget"
        onAddAccountClick={onAddAccountClick}
      />
    )
    await userEvent.click(screen.getByText("Add Account"))
    expect(onAddAccountClick).toHaveBeenCalledOnce()
  })

  it("renders with empty accounts", () => {
    wrap(<PureSidebar budgetName="My Budget" accounts={[]} activePath="/budget" onAddAccountClick={() => {}} />)
    expect(screen.getByText("My Budget")).toBeInTheDocument()
    expect(screen.getByText("Add Account")).toBeInTheDocument()
  })

  it("shows 'Personal Budget' subtitle", () => {
    wrap(
      <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={() => {}} />
    )
    expect(screen.getByText("Personal Budget")).toBeInTheDocument()
  })
})
