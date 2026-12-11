import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { DateRangePicker } from "./DateRangePicker"

const meta: Meta<typeof DateRangePicker> = {
  title: "Shared/DateRangePicker",
  component: DateRangePicker,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof DateRangePicker>

export const AllStates: Story = {
  name: "All States",
  render: () => (
    <div style={{ maxWidth: 400 }}>
      <Stack gap="lg">
        <div>
          <Text fw={700}>Default (no value)</Text>
          <DateRangePicker value={[null, null]} onChange={() => {}} label="Date Range" />
        </div>
        <div>
          <Text fw={700}>With Value</Text>
          <DateRangePicker value={["2025-01-15", "2025-02-15"]} onChange={() => {}} label="Date Range" />
        </div>
      </Stack>
    </div>
  )
}

const InteractiveTemplate = () => {
  const [value, setValue] = useState<[string | null, string | null]>([null, null])

  return (
    <div style={{ maxWidth: 400 }}>
      <DateRangePicker label="Select Date Range" value={value} onChange={setValue} />
      <p style={{ marginTop: 8, fontSize: 14, color: "#666" }}>Value: {JSON.stringify(value)}</p>
    </div>
  )
}

export const Interactive: Story = {
  render: () => <InteractiveTemplate />
}
