import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button } from "@mantine/core"
import { AddCategoryPopover } from "./AddCategoryPopover"

const meta: Meta<typeof AddCategoryPopover> = {
  title: "Modals/AddCategoryPopover",
  component: AddCategoryPopover,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof AddCategoryPopover>

export const Default: Story = {
  args: {
    opened: true,
    onClose: () => {},
    onSubmit: async (data) => {
      console.log("Submitted:", data)
    },
    group: "grp-1",
    target: <Button>Add Category</Button>
  }
}

export const Closed: Story = {
  args: {
    opened: false,
    onClose: () => {},
    onSubmit: async () => {},
    group: "grp-1",
    target: <Button>Add Category</Button>
  }
}

const InteractiveTemplate = () => {
  const [opened, setOpened] = useState(false)

  return (
    <AddCategoryPopover
      opened={opened}
      onClose={() => setOpened(false)}
      onSubmit={async (data) => {
        console.log("Submitted:", data)
        await new Promise((r) => setTimeout(r, 500))
      }}
      group="grp-1"
      target={<Button onClick={() => setOpened(true)}>Add Category</Button>}
    />
  )
}

export const Interactive: Story = {
  render: () => <InteractiveTemplate />
}

const ErrorTemplate = () => {
  const [opened, setOpened] = useState(true)

  return (
    <AddCategoryPopover
      opened={opened}
      onClose={() => setOpened(false)}
      onSubmit={async () => {
        throw new Error("Category already exists in this group")
      }}
      group="grp-1"
      target={<Button>Add Category</Button>}
    />
  )
}

export const WithError: Story = {
  render: () => <ErrorTemplate />
}
