import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { MoneyInput } from "./MoneyInput"

const meta: Meta<typeof MoneyInput> = {
  title: "Shared/MoneyInput",
  component: MoneyInput,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 280 }}>
        <Story />
      </div>
    )
  ]
}

export default meta

type Story = StoryObj<typeof MoneyInput>

export const AllStates: Story = {
  render: () => (
    <Stack gap="lg">
      <div>
        <Text fw={700} mb={4}>
          Default (empty)
        </Text>
        <MoneyInput value={0} onChange={() => {}} label="Amount" />
      </div>
      <div>
        <Text fw={700} mb={4}>
          With Value ($150)
        </Text>
        <MoneyInput value={150} onChange={() => {}} label="Amount" />
      </div>
      <div>
        <Text fw={700} mb={4}>
          Negative Value (-$50)
        </Text>
        <MoneyInput value={-50} onChange={() => {}} label="Amount" />
      </div>
      <div>
        <Text fw={700} mb={4}>
          With Label
        </Text>
        <MoneyInput value={250} onChange={() => {}} label="Current balance" placeholder="Enter amount" />
      </div>
    </Stack>
  )
}

const InteractiveTemplate = () => {
  const [value, setValue] = useState(100)

  return (
    <div>
      <MoneyInput
        label="Editable Amount"
        value={value}
        onChange={setValue}
        onCommit={(v) => console.log("Committed:", v)}
      />
      <p style={{ marginTop: 8, fontSize: 14, color: "#666" }}>Current value: {value}</p>
    </div>
  )
}

export const Interactive: Story = {
  render: () => <InteractiveTemplate />
}
