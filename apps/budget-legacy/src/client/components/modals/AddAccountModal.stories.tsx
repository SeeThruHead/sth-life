import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button } from "@mantine/core"
import { AddAccountModal } from "./AddAccountModal"

const meta: Meta<typeof AddAccountModal> = {
  title: "Modals/AddAccountModal",
  component: AddAccountModal,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof AddAccountModal>

export const Default: Story = {
  args: {
    opened: true,
    onClose: () => {},
    onSubmit: async (data) => {
      console.log("Submitted:", data)
    }
  }
}

export const Closed: Story = {
  args: {
    opened: false,
    onClose: () => {},
    onSubmit: async () => {}
  }
}

const InteractiveTemplate = () => {
  const [opened, setOpened] = useState(false)

  return (
    <>
      <Button onClick={() => setOpened(true)}>Open Add Account Modal</Button>
      <AddAccountModal
        opened={opened}
        onClose={() => setOpened(false)}
        onSubmit={async (data) => {
          console.log("Submitted:", data)
          await new Promise((r) => setTimeout(r, 500))
        }}
      />
    </>
  )
}

export const Interactive: Story = {
  render: () => <InteractiveTemplate />
}

const ErrorTemplate = () => {
  const [opened, setOpened] = useState(true)

  return (
    <AddAccountModal
      opened={opened}
      onClose={() => setOpened(false)}
      onSubmit={async () => {
        throw new Error("Account name already exists")
      }}
    />
  )
}

export const WithError: Story = {
  render: () => <ErrorTemplate />
}
