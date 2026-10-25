import { Group, Text, Paper, Button } from "@mantine/core"
import { IconCircleCheck, IconCircle, IconRefresh } from "@tabler/icons-react"
import type { AccountView } from "../../types"
import { formatDollarsAbs } from "../../lib/format"

export interface AccountHeaderProps {
  account: AccountView
  onReconcile?: () => void
}

export const AccountHeader = ({ account, onReconcile }: AccountHeaderProps) => (
  <Paper
    id="account-header"
    px="lg"
    py="sm"
    bd="0 0 1px 0 solid var(--budget-surface-border)"
    bg="var(--budget-header-bg)"
    style={{ position: "sticky", top: 0, zIndex: 10, flexShrink: 0 }}
  >
    <Group justify="space-between" align="flex-start">
      <Text size="xl" fw={700} mb={2}>
        {account.name}
      </Text>
      {onReconcile && (
        <Button variant="subtle" size="compact-sm" leftSection={<IconRefresh size={14} />} onClick={onReconcile}>
          Reconcile
        </Button>
      )}
    </Group>
    <Group gap="sm">
      <Group gap={4}>
        <IconCircleCheck size={14} color="var(--budget-success-filled)" />
        <Text size="sm" fw={600}>
          {formatDollarsAbs(account.clearedBalance)}
        </Text>
        <Text size="xs" c="dimmed">
          Cleared
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        +
      </Text>
      <Group gap={4}>
        <IconCircle size={14} color="var(--budget-surface-muted-text)" />
        <Text size="sm" fw={600}>
          {formatDollarsAbs(account.unclearedBalance)}
        </Text>
        <Text size="xs" c="dimmed">
          Uncleared
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        =
      </Text>
      <Text size="sm" fw={700}>
        {formatDollarsAbs(account.balance)}
      </Text>
      <Text size="xs" c="dimmed">
        Working Balance
      </Text>
    </Group>
  </Paper>
)
