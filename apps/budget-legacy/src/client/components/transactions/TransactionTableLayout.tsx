import { Table, Text } from "@mantine/core"
import type { ReactNode } from "react"

export const TRANSACTION_GRID_COLUMNS = "36px 28px 100px 1fr 1fr 1fr 100px 100px 36px"
export const TRANSACTION_GRID_COLUMNS_WITH_INFO = "36px 20px 28px 100px 1fr 1fr 1fr 100px 100px 36px"

export interface TransactionTableLayoutProps {
  children: ReactNode
  header?: boolean
}

export const TransactionTableLayout = ({ children, header }: TransactionTableLayoutProps) => (
  <Table layout="fixed">
    {header && (
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={36} />
          <Table.Th w={28} />
          <Table.Th w={100}>
            <Text size="xs" fw={600} c="dimmed">
              DATE
            </Text>
          </Table.Th>
          <Table.Th>
            <Text size="xs" fw={600} c="dimmed">
              PAYEE
            </Text>
          </Table.Th>
          <Table.Th>
            <Text size="xs" fw={600} c="dimmed">
              CATEGORY
            </Text>
          </Table.Th>
          <Table.Th>
            <Text size="xs" fw={600} c="dimmed">
              MEMO
            </Text>
          </Table.Th>
          <Table.Th w={200} ta="right">
            <Text size="xs" fw={600} c="dimmed">
              AMOUNT
            </Text>
          </Table.Th>
          <Table.Th w={36}>
            <Text size="xs" fw={600} c="dimmed">
              STATUS
            </Text>
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
    )}
    <Table.Tbody>{children}</Table.Tbody>
  </Table>
)
