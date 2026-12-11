import type { Meta, StoryObj } from "@storybook/react-vite"
import { TargetEditor } from "./TargetEditor"
import { fn } from "storybook/test"
import { Stack, Text } from "@mantine/core"

const meta: Meta<typeof TargetEditor> = {
  title: "Budget/TargetEditor",
  component: TargetEditor,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    )
  ],
  args: {
    onSave: fn(),
    onCancel: fn()
  }
}

export default meta

type Story = StoryObj<typeof TargetEditor>

export const AllStates: Story = {
  render: (args) => (
    <Stack gap="lg">
      <div>
        <Text fw="bold">Default (empty)</Text>
        <TargetEditor {...args} />
      </div>
      <div>
        <Text fw="bold">Monthly Prefilled</Text>
        <TargetEditor
          {...args}
          initial={{
            type: "monthly",
            amount: 500,
            dayOfMonth: 15,
            nextPeriodBehavior: "set_aside"
          }}
        />
      </div>
      <div>
        <Text fw="bold">Weekly Prefilled</Text>
        <TargetEditor
          {...args}
          initial={{
            type: "weekly",
            amount: 150,
            dayOfWeek: 1,
            nextPeriodBehavior: "refill"
          }}
        />
      </div>
      <div>
        <Text fw="bold">Yearly Prefilled</Text>
        <TargetEditor
          {...args}
          initial={{
            type: "yearly",
            amount: 2400,
            targetDate: new Date("2026-12-31"),
            nextPeriodBehavior: "set_aside"
          }}
        />
      </div>
      <div>
        <Text fw="bold">Custom Prefilled</Text>
        <TargetEditor
          {...args}
          initial={{
            type: "custom",
            amount: 1000,
            customBehavior: "balance"
          }}
        />
      </div>
      <div>
        <Text fw="bold">With Delete Button</Text>
        <TargetEditor
          {...args}
          initial={{
            type: "monthly",
            amount: 300,
            dayOfMonth: 0,
            nextPeriodBehavior: "set_aside"
          }}
          onDelete={fn()}
        />
      </div>
    </Stack>
  )
}
