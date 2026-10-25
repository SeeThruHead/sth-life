import { Table, Text } from "@mantine/core"
import type { ReactNode } from "react"

export const BUDGET_CHECKBOX_COL_WIDTH = 60
export const BUDGET_ASSIGNED_COL_WIDTH = "18%"
export const BUDGET_ACTIVITY_COL_WIDTH = "18%"
export const BUDGET_AVAILABLE_COL_WIDTH = "19%"

export interface BudgetTableLayoutProps {
  children: ReactNode
  header?: boolean
}

export const BudgetTableLayout = ({ children, header }: BudgetTableLayoutProps) => (
  <Table horizontalSpacing="sm" verticalSpacing={4} style={{ tableLayout: "fixed" }}>
    {header && (
      <Table.Thead>
        <Table.Tr h="2.75rem" bd="0 0 2px 0 solid var(--budget-surface-border-strong)">
          <Table.Th w={BUDGET_CHECKBOX_COL_WIDTH} pl={8} pr={0} />
          <Table.Th pl={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Category
            </Text>
          </Table.Th>
          <Table.Th w={BUDGET_ASSIGNED_COL_WIDTH} ta="right">
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Assigned
            </Text>
          </Table.Th>
          <Table.Th w={BUDGET_ACTIVITY_COL_WIDTH} ta="right">
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Activity
            </Text>
          </Table.Th>
          <Table.Th w={BUDGET_AVAILABLE_COL_WIDTH} ta="right" pr={16}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Available
            </Text>
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
    )}
    <Table.Tbody>{children}</Table.Tbody>
  </Table>
)
