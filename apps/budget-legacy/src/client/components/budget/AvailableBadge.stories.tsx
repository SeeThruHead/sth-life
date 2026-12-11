import type { Meta, StoryObj } from "@storybook/react-vite"
import { Group, Stack, Text } from "@mantine/core"
import { AvailableBadge } from "./AvailableBadge"

const meta: Meta<typeof AvailableBadge> = {
  title: "Budget/AvailableBadge",
  component: AvailableBadge,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof AvailableBadge>

export const AllStates: Story = {
  render: () => (
    <Group gap="xl">
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Positive
        </Text>
        <AvailableBadge amount={250} />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Negative
        </Text>
        <AvailableBadge amount={-45} />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Zero
        </Text>
        <AvailableBadge amount={0} />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Target Met
        </Text>
        <AvailableBadge amount={500} targetMet />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Underfunded
        </Text>
        <AvailableBadge amount={100} underfunded />
      </Stack>
    </Group>
  )
}
