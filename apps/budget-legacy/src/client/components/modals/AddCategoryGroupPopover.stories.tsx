import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button } from "@mantine/core"
import { AddCategoryGroupPopover } from "./AddCategoryGroupPopover"

const meta: Meta<typeof AddCategoryGroupPopover> = {
  title: "Modals/AddCategoryGroupPopover",
  component: AddCategoryGroupPopover,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof AddCategoryGroupPopover>

export const Default: Story = {
  args: {
    opened: true,
    onClose: () => {},
    onSubmit: async (data) => {
      console.log("Submitted:", data)
    },
    target: <Button>Add Category Group</Button>
  }
}

export const Closed: Story = {
  args: {
    opened: false,
    onClose: () => {},
    onSubmit: async () => {},
    target: <Button>Add Category Group</Button>
  }
}

const InteractiveTemplate = () => {
  const [opened, setOpened] = useState(false)

  return (
    <AddCategoryGroupPopover
      opened={opened}
      onClose={() => setOpened(false)}
      onSubmit={async (data) => {
        console.log("Submitted:", data)
        await new Promise((r) => setTimeout(r, 500))
      }}
      target={<Button onClick={() => setOpened(true)}>Add Category Group</Button>}
    />
  )
}

export const Interactive: Story = {
  render: () => <InteractiveTemplate />
}

const ErrorTemplate = () => {
  const [opened, setOpened] = useState(true)

  return (
    <AddCategoryGroupPopover
      opened={opened}
      onClose={() => setOpened(false)}
      onSubmit={async () => {
        throw new Error("Group name already exists")
      }}
      target={<Button>Add Category Group</Button>}
    />
  )
}

export const WithError: Story = {
  render: () => <ErrorTemplate />
}
