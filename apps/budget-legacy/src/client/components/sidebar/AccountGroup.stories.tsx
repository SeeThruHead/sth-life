import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Stack, Text } from "@mantine/core"
import { AccountGroup } from "./AccountGroup"
import type { AccountView } from "../../types"

const meta: Meta<typeof AccountGroup> = {
  title: "Sidebar/AccountGroup",
  component: AccountGroup,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Box bg="#1e2a3a" p="md" style={{ width: 260 }}>
        <Story />
      </Box>
    )
  ]
}

export default meta

type Story = StoryObj<typeof AccountGroup>

const sampleAccounts: AccountView[] = [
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

const negativeAccount: AccountView = {
  id: "acc-neg",
  name: "Overdrawn",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: -250,
  clearedBalance: -250,
  unclearedBalance: 0
}

export const AllStates: Story = {
  render: () => (
    <Stack gap="md">
      <div>
        <Text size="xs" fw={600} c="white" mb={4}>
          Expanded
        </Text>
        <AccountGroup
          label="CASH"
          accounts={sampleAccounts}
          total={16606.83}
          collapsed={false}
          onToggle={() => {}}
          activePath=""
        />
      </div>
      <div>
        <Text size="xs" fw={600} c="white" mb={4}>
          Collapsed
        </Text>
        <AccountGroup
          label="CASH"
          accounts={sampleAccounts}
          total={16606.83}
          collapsed
          onToggle={() => {}}
          activePath=""
        />
      </div>
      <div>
        <Text size="xs" fw={600} c="white" mb={4}>
          With negative balance account
        </Text>
        <AccountGroup
          label="CASH"
          accounts={[negativeAccount]}
          total={-250}
          collapsed={false}
          onToggle={() => {}}
          activePath=""
        />
      </div>
    </Stack>
  )
}
