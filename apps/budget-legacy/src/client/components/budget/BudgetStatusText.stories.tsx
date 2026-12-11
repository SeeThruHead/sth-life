import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { BudgetStatusText } from "./BudgetStatusText"

const meta: Meta<typeof BudgetStatusText> = {
  title: "Budget/BudgetStatusText",
  component: BudgetStatusText,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof BudgetStatusText>

export const AllStates: Story = {
  render: () => (
    <Stack gap="md">
      <div>
        <Text size="xs" fw={600} mb={4}>
          No target (renders nothing)
        </Text>
        <BudgetStatusText spent={50} available={100} assigned={150} targetAmount={null} targetDate={null} />
        <Text size="xs" c="dimmed" fs="italic">
          No target: renders nothing
        </Text>
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Funded
        </Text>
        <BudgetStatusText spent={0} available={500} assigned={500} targetAmount={500} targetDate={null} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Partially spent
        </Text>
        <BudgetStatusText spent={200} available={300} assigned={500} targetAmount={500} targetDate={null} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Fully spent
        </Text>
        <BudgetStatusText spent={500} available={0} assigned={500} targetAmount={500} targetDate={null} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Underfunded no date
        </Text>
        <BudgetStatusText spent={0} available={200} assigned={200} targetAmount={500} targetDate={null} />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Underfunded with date
        </Text>
        <BudgetStatusText spent={0} available={200} assigned={200} targetAmount={500} targetDate="2026-02-28" />
      </div>
      <div>
        <Text size="xs" fw={600} mb={4}>
          Overspent
        </Text>
        <BudgetStatusText spent={800} available={-300} assigned={500} targetAmount={null} targetDate={null} />
      </div>
    </Stack>
  )
}
