import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Stack, Text } from "@mantine/core"
import { PureSidebar } from "./PureSidebar"
import type { AccountView } from "../../types"

const meta: Meta<typeof PureSidebar> = {
  title: "Sidebar/PureSidebar",
  component: PureSidebar,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof PureSidebar>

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
  },
  {
    id: "acc-3",
    name: "Cash Wallet",
    type: "cash",
    closed: false,
    sortOrder: 2,
    note: null,
    balance: 85.5,
    clearedBalance: 85.5,
    unclearedBalance: 0
  }
]

const mockAccountsWithClosed: AccountView[] = [
  ...mockAccounts,
  {
    id: "acc-4",
    name: "Old Savings",
    type: "savings",
    closed: true,
    sortOrder: 3,
    note: null,
    balance: 0,
    clearedBalance: 0,
    unclearedBalance: 0
  }
]

const noop = () => {}

const SidebarContainer = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box>
    <Text fw={700} mb="xs">
      {label}
    </Text>
    <Box bg="#1e2a3a" style={{ width: 260, height: 400 }}>
      {children}
    </Box>
  </Box>
)

export const AllStates: Story = {
  render: () => (
    <Stack gap="lg">
      <SidebarContainer label="Budget Active">
        <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={noop} />
      </SidebarContainer>

      <SidebarContainer label="All Accounts Active">
        <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/accounts" onAddAccountClick={noop} />
      </SidebarContainer>

      <SidebarContainer label="Account Active">
        <PureSidebar
          budgetName="My Budget"
          accounts={mockAccounts}
          activePath="/accounts/acc-1"
          onAddAccountClick={noop}
        />
      </SidebarContainer>

      <SidebarContainer label="Default">
        <PureSidebar budgetName="My Budget" accounts={mockAccounts} activePath="/budget" onAddAccountClick={noop} />
      </SidebarContainer>

      <SidebarContainer label="Empty Accounts">
        <PureSidebar budgetName="New Budget" accounts={[]} activePath="/budget" onAddAccountClick={noop} />
      </SidebarContainer>

      <SidebarContainer label="With Closed Accounts">
        <PureSidebar
          budgetName="Family Budget"
          accounts={mockAccountsWithClosed}
          activePath="/budget"
          onAddAccountClick={noop}
        />
      </SidebarContainer>
    </Stack>
  )
}
