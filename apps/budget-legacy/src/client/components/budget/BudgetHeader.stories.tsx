import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { BudgetHeader } from "./BudgetHeader"
import { fn } from "storybook/test"

const meta: Meta<typeof BudgetHeader> = {
  title: "Budget/BudgetHeader",
  component: BudgetHeader,
  tags: ["autodocs"],
  args: {
    onMonthPrev: fn(),
    onMonthNext: fn()
  }
}

export default meta

type Story = StoryObj<typeof BudgetHeader>

const sharedArgs = {
  groups: [],
  categoryRows: [],
  onMonthPrev: fn(),
  onMonthNext: fn()
}

export const AllStates: Story = {
  render: () => (
    <Stack gap="lg">
      <div>
        <Text fw={700}>Positive RTA ($500)</Text>
        <BudgetHeader
          month="2026-02"
          readyToAssign={{
            income: 5000,
            budgeted: 4500,
            amount: 500,
            inflowsThisMonth: 5000,
            assignedThisMonth: 4500,
            leftoverFromPrevious: 0
          }}
          {...sharedArgs}
        />
      </div>
      <div>
        <Text fw={700}>Zero RTA ($0)</Text>
        <BudgetHeader
          month="2026-03"
          readyToAssign={{
            income: 3000,
            budgeted: 3000,
            amount: 0,
            inflowsThisMonth: 3000,
            assignedThisMonth: 3000,
            leftoverFromPrevious: 0
          }}
          {...sharedArgs}
        />
      </div>
      <div>
        <Text fw={700}>Negative RTA (-$200)</Text>
        <BudgetHeader
          month="2026-02"
          readyToAssign={{
            income: 2000,
            budgeted: 2200,
            amount: -200,
            inflowsThisMonth: 2000,
            assignedThisMonth: 2200,
            leftoverFromPrevious: 0
          }}
          {...sharedArgs}
        />
      </div>
      <div>
        <Text fw={700}>Null RTA</Text>
        <BudgetHeader month="2026-01" readyToAssign={null} {...sharedArgs} />
      </div>
    </Stack>
  )
}
