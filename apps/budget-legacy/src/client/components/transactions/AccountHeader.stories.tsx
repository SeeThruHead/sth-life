import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { AccountHeader } from "./AccountHeader"
import type { AccountView } from "../../types"

const meta: Meta<typeof AccountHeader> = {
  title: "Transactions/AccountHeader",
  component: AccountHeader,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof AccountHeader>

const checkingAccount: AccountView = {
  id: "acc-1",
  name: "My Checking",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 4523.87,
  clearedBalance: 3890.42,
  unclearedBalance: 633.45
}

const savingsAccount: AccountView = {
  id: "acc-2",
  name: "🏦 Emergency Fund",
  type: "savings",
  closed: false,
  sortOrder: 1,
  note: null,
  balance: 15000.0,
  clearedBalance: 15000.0,
  unclearedBalance: 0
}

const creditCardAccount: AccountView = {
  id: "acc-3",
  name: "Chase Sapphire",
  type: "credit_card",
  closed: false,
  sortOrder: 2,
  note: null,
  balance: -2450.33,
  clearedBalance: -2100.0,
  unclearedBalance: -350.33
}

export const AllStates: Story = {
  render: () => (
    <Stack gap="md">
      <div>
        <Text size="xs" fw={600} mb={4}>
          Checking positive
        </Text>
        <AccountHeader account={checkingAccount} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Credit Card
        </Text>
        <AccountHeader account={creditCardAccount} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          With reconcile button
        </Text>
        <AccountHeader account={checkingAccount} onReconcile={() => {}} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Zero balance
        </Text>
        <AccountHeader account={{ ...checkingAccount, balance: 0, clearedBalance: 0, unclearedBalance: 0 }} />
      </div>
    </Stack>
  )
}
