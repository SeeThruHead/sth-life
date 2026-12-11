import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { AccountGroup } from "./AccountGroup"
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

describe("AccountGroup", () => {
  it("renders the group label", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={() => {}}
        activePath=""
      />
    )
    expect(screen.getByText("CASH")).toBeInTheDocument()
  })

  it("renders the formatted total", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={() => {}}
        activePath=""
      />
    )
    expect(screen.getByText("$16,521.33")).toBeInTheDocument()
  })

  it("renders account names when not collapsed", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={() => {}}
        activePath=""
      />
    )
    expect(screen.getByText("Main Checking")).toBeInTheDocument()
    expect(screen.getByText("Savings")).toBeInTheDocument()
  })

  it("hides accounts when collapsed", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={true}
        onToggle={() => {}}
        activePath=""
      />
    )
    expect(screen.queryByText("Main Checking")).not.toBeInTheDocument()
    expect(screen.queryByText("Savings")).not.toBeInTheDocument()
  })

  it("calls onToggle when the header is clicked", async () => {
    const onToggle = vi.fn()
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={onToggle}
        activePath=""
      />
    )
    await userEvent.click(screen.getByText("CASH"))
    expect(onToggle).toHaveBeenCalledOnce()
  })

  it("renders account balance for each account", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={() => {}}
        activePath=""
      />
    )
    expect(screen.getByText("$4,521.33")).toBeInTheDocument()
    expect(screen.getByText("$12,000.00")).toBeInTheDocument()
  })

  it("marks the active account based on activePath", () => {
    wrap(
      <AccountGroup
        label="CASH"
        accounts={mockAccounts}
        total={16521.33}
        collapsed={false}
        onToggle={() => {}}
        activePath="/accounts/acc-1"
      />
    )
    const activeLink = screen.getByText("Main Checking").closest("a")
    expect(activeLink).toHaveAttribute("data-active", "true")
  })

  it("shows negative balances", () => {
    const accountsWithNegative: AccountView[] = [
      {
        id: "acc-3",
        name: "Overdrawn",
        type: "checking",
        closed: false,
        sortOrder: 0,
        note: null,
        balance: -250.0,
        clearedBalance: -250.0,
        unclearedBalance: 0
      }
    ]

    wrap(
      <AccountGroup
        label="CASH"
        accounts={accountsWithNegative}
        total={-250.0}
        collapsed={false}
        onToggle={() => {}}
        activePath=""
      />
    )
    // -$250.00 appears both in the header total and the account balance
    const matches = screen.getAllByText("-$250.00")
    expect(matches).toHaveLength(2)
  })
})
