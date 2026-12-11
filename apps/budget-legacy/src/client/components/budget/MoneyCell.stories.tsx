import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Table, Text } from "@mantine/core"
import { MoneyCell } from "./MoneyCell"

const meta: Meta<typeof MoneyCell> = {
  title: "Budget/MoneyCell",
  component: MoneyCell,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof MoneyCell>

function MoneyCellStateful({ value: init, readOnly }: { value: number; readOnly: boolean }) {
  const [value, setValue] = useState(init)

  return <MoneyCell value={value} onChange={setValue} readOnly={readOnly} />
}

const variants = [
  { label: "Positive value", value: 500, readOnly: false },
  { label: "Negative value", value: -150.75, readOnly: false },
  { label: "Zero", value: 0, readOnly: false },
  { label: "Read-only", value: 300, readOnly: true }
] as const

export const AllStates: Story = {
  render: () => (
    <Table horizontalSpacing="sm" verticalSpacing={4} style={{ tableLayout: "fixed" }} maw={400}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Variant
            </Text>
          </Table.Th>
          <Table.Th w="50%" ta="right">
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Assigned
            </Text>
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {variants.map(({ label, value, readOnly }) => (
          <Table.Tr key={label}>
            <Table.Td>
              <Text size="sm">{label}</Text>
            </Table.Td>
            <Table.Td ta="right" style={{ overflow: "hidden" }}>
              <MoneyCellStateful value={value} readOnly={readOnly} />
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}
