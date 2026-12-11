import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Group, Stack, Text } from "@mantine/core"
import { TargetProgressBar } from "./TargetProgressBar"

const meta: Meta<typeof TargetProgressBar> = {
  title: "Budget/TargetProgressBar",
  component: TargetProgressBar,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 480, padding: 24 }}>
        <Story />
      </div>
    )
  ]
}

export default meta

type Story = StoryObj<typeof TargetProgressBar>

function formatMoney(n: number) {
  return `$${n.toLocaleString("en-CA", { minimumFractionDigits: 2 })}`
}

interface Scenario {
  heading: string
  category: string
  assigned: number
  spent: number
  target?: number
}

function ScenarioCard({ heading, category, assigned, spent, target }: Scenario) {
  const available = assigned - spent

  return (
    <Box
      p="sm"
      style={{
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: 8
      }}
    >
      <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={4}>
        {heading}
      </Text>
      <Group justify="space-between" mb={6}>
        <Text size="sm" fw={600}>
          {category}
        </Text>
        <Text size="sm" fw={600} c={available < 0 ? "red" : available === 0 ? "dimmed" : "teal"}>
          {formatMoney(available)} available
        </Text>
      </Group>
      <TargetProgressBar assigned={assigned} spent={spent} target={target} />
      <Group gap="lg" mt={6}>
        <Text size="xs" c="dimmed">
          Assigned {formatMoney(assigned)}
        </Text>
        <Text size="xs" c="dimmed">
          Spent {formatMoney(spent)}
        </Text>
        {target != null && (
          <Text size="xs" c="dimmed">
            Target {formatMoney(target)}
          </Text>
        )}
      </Group>
    </Box>
  )
}

export const AllStates: Story = {
  render: () => (
    <Stack gap="md">
      <Text fw={700} size="lg">
        Without Target
      </Text>

      <ScenarioCard heading="Empty — nothing assigned or spent" category="Vacation Fund" assigned={0} spent={0} />

      <ScenarioCard heading="Assigned only — no spending yet" category="Emergency Fund" assigned={500} spent={0} />

      <ScenarioCard heading="Partially spent" category="Groceries" assigned={500} spent={200} />

      <ScenarioCard heading="Fully spent — nothing left" category="Dining Out" assigned={500} spent={500} />

      <ScenarioCard
        heading="Overspent — spending exceeds assigned"
        category="Entertainment"
        assigned={500}
        spent={800}
      />

      <Text fw={700} size="lg" mt="md">
        With Target
      </Text>

      <ScenarioCard
        heading="Underfunded — assigned less than target"
        category="New Laptop"
        assigned={200}
        spent={0}
        target={500}
      />

      <ScenarioCard
        heading="On track — funded and partially spent"
        category="Car Insurance"
        assigned={500}
        spent={200}
        target={500}
      />

      <ScenarioCard heading="Overspent with target" category="Home Repairs" assigned={500} spent={800} target={500} />
    </Stack>
  )
}
