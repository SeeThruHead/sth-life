import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Text, Stack } from "@mantine/core"
import { AppLayout } from "./AppLayout"
import { PureSidebar } from "../sidebar/PureSidebar"
import { PureBudgetPage } from "../budget/PureBudgetPage"
import { useBudgetStoryState } from "../budget/useBudgetStoryState"
import { sidebarAccounts } from "../pages/_sidebarData"

const meta: Meta<typeof AppLayout> = {
  title: "Layout/AppLayout",
  component: AppLayout,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen"
  }
}

export default meta

type Story = StoryObj<typeof AppLayout>

const MockSidebar = () => (
  <Stack gap={0} h="100%">
    <Box px="sm" py="sm" style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
      <Text size="sm" fw={700} c="white">
        My Budget
      </Text>
      <Text size="xs" c="rgba(255,255,255,0.45)">
        Personal Budget
      </Text>
    </Box>
    <Box px="sm" pt="sm">
      <Text size="sm" c="rgba(255,255,255,0.85)">
        Budget
      </Text>
      <Text size="sm" c="rgba(255,255,255,0.85)">
        All Accounts
      </Text>
    </Box>
  </Stack>
)

export const Default: Story = {
  args: {
    sidebar: <MockSidebar />,
    children: (
      <Box p="xl">
        <Text size="xl" fw={700}>
          Main Content Area
        </Text>
        <Text c="dimmed" mt="sm">
          This is the main content area of the application.
        </Text>
      </Box>
    )
  }
}

const WithBudgetContentRender = () => {
  const state = useBudgetStoryState()

  return (
    <AppLayout
      sidebar={
        <PureSidebar
          budgetName="My Budget"
          accounts={sidebarAccounts}
          activePath="/budget"
          onAddAccountClick={() => console.log("Add account")}
        />
      }
    >
      <PureBudgetPage
        {...state}
        loading={false}
        onAddGroup={() => console.log("Add group")}
        onAddCategory={(group) => console.log("Add category", group)}
      />
    </AppLayout>
  )
}

export const WithBudgetContent: Story = {
  render: () => <WithBudgetContentRender />
}

export const EmptyContent: Story = {
  args: {
    sidebar: <MockSidebar />,
    children: null
  }
}
