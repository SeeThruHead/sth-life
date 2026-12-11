import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Stack, Text } from "@mantine/core"
import { TransactionToolbar } from "./TransactionToolbar"

const meta: Meta<typeof TransactionToolbar> = {
  title: "Transactions/TransactionToolbar",
  component: TransactionToolbar,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof TransactionToolbar>

const noop = () => {}

export const AllStates: Story = {
  name: "All States",
  render: () => (
    <Box
      maw={860}
      p="md"
      style={{ border: "1px solid var(--mantine-color-default-border)", borderRadius: "var(--mantine-radius-md)" }}
    >
      <Stack gap="lg">
        <div>
          <Text fw={700} mb={4}>
            Default
          </Text>
          <TransactionToolbar accountName="Checking" search="" onSearchChange={noop} onAddTransaction={noop} />
        </div>
        <div>
          <Text fw={700} mb={4}>
            With Search Query
          </Text>
          <TransactionToolbar accountName="Savings" search="grocery" onSearchChange={noop} onAddTransaction={noop} />
        </div>
        <div>
          <Text fw={700} mb={4}>
            Hidden Add Button
          </Text>
          <TransactionToolbar
            accountName="Checking"
            search=""
            onSearchChange={noop}
            onAddTransaction={noop}
            hideAddButton
          />
        </div>
        <div>
          <Text fw={700} mb={4}>
            With Undo/Redo
          </Text>
          <TransactionToolbar
            accountName="Checking"
            search=""
            onSearchChange={noop}
            onAddTransaction={noop}
            canUndo
            canRedo={false}
            onUndo={noop}
            onRedo={noop}
          />
        </div>
      </Stack>
    </Box>
  )
}

export const Interactive: Story = {
  render: () => {
    const [search, setSearch] = useState("")

    return (
      <Box
        maw={860}
        p="md"
        style={{ border: "1px solid var(--mantine-color-default-border)", borderRadius: "var(--mantine-radius-md)" }}
      >
        <TransactionToolbar
          accountName="Checking"
          search={search}
          onSearchChange={setSearch}
          onAddTransaction={() => alert("Add transaction")}
        />
      </Box>
    )
  }
}
