import type { Meta, StoryObj } from "@storybook/react-vite"
import { Group, Stack, Text } from "@mantine/core"
import { ClearedIcon } from "./ClearedIcon"

const meta: Meta<typeof ClearedIcon> = {
  title: "Transactions/ClearedIcon",
  component: ClearedIcon,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof ClearedIcon>

export const AllStates: Story = {
  render: () => (
    <Group gap="xl">
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Cleared
        </Text>
        <ClearedIcon status="cleared" />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Uncleared
        </Text>
        <ClearedIcon status="uncleared" />
      </Stack>
      <Stack align="center" gap={4}>
        <Text size="xs" fw={600}>
          Reconciled
        </Text>
        <ClearedIcon status="reconciled" />
      </Stack>
    </Group>
  )
}
