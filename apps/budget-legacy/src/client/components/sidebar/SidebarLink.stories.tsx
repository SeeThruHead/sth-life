import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Stack, Text } from "@mantine/core"
import { IconLayoutGrid, IconList } from "@tabler/icons-react"
import { SidebarLink } from "./SidebarLink"

const sidebarVars: Record<string, string> = {
  "--sidebar-text": "rgba(255,255,255,0.85)",
  "--sidebar-text-muted": "rgba(255,255,255,0.45)",
  "--sidebar-text-active": "white",
  "--sidebar-hover": "rgba(255,255,255,0.12)",
  "--sidebar-active": "rgba(255,255,255,0.15)"
}

const meta: Meta<typeof SidebarLink> = {
  title: "Sidebar/SidebarLink",
  component: SidebarLink,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Box bg="#1e2a3a" p="md" style={{ width: 260, ...sidebarVars }}>
        <Story />
      </Box>
    )
  ]
}

export default meta

type Story = StoryObj<typeof SidebarLink>

export const AllStates: Story = {
  render: () => (
    <Stack gap="xs">
      <div>
        <Text size="xs" fw={600} c="white" mb={4}>
          Active
        </Text>
        <SidebarLink to="/budget" label="Budget" icon={<IconLayoutGrid size={18} />} active />
      </div>
      <div>
        <Text size="xs" fw={600} c="white" mb={4}>
          Inactive
        </Text>
        <SidebarLink to="/accounts" label="All Accounts" icon={<IconList size={18} />} active={false} />
      </div>
    </Stack>
  )
}
