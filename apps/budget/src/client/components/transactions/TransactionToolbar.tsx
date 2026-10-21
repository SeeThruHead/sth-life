import { Group, Paper, Button, TextInput, ActionIcon, Tooltip } from "@mantine/core"
import { IconPlus, IconSearch, IconArrowBackUp, IconArrowForwardUp } from "@tabler/icons-react"

export interface TransactionToolbarProps {
  accountName: string
  search: string
  onSearchChange: (value: string) => void
  onAddTransaction: () => void
  hideAddButton?: boolean
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
}

export const TransactionToolbar = ({
  accountName,
  search,
  onSearchChange,
  onAddTransaction,
  hideAddButton,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}: TransactionToolbarProps) => (
  <Paper
    px="lg"
    py="xs"
    bd="0 0 1px 0 solid var(--budget-surface-border)"
    bg="var(--budget-header-bg)"
    style={{ flexShrink: 0 }}
  >
    <Group justify="space-between">
      <Group gap="md">
        {!hideAddButton && (
          <Button
            variant="subtle"
            color="brand"
            size="xs"
            leftSection={<IconPlus size={14} />}
            onClick={onAddTransaction}
          >
            Add Transaction
          </Button>
        )}
        {onUndo && (
          <Tooltip label="Undo (Cmd+Z)" position="bottom">
            <ActionIcon variant="subtle" color="gray" size="sm" disabled={!canUndo} onClick={onUndo}>
              <IconArrowBackUp size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {onRedo && (
          <Tooltip label="Redo (Cmd+Shift+Z)" position="bottom">
            <ActionIcon variant="subtle" color="gray" size="sm" disabled={!canRedo} onClick={onRedo}>
              <IconArrowForwardUp size={16} />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
      <Group gap="sm">
        <TextInput
          size="xs"
          placeholder={`Search ${accountName}...`}
          leftSection={<IconSearch size={14} />}
          value={search}
          onChange={(e) => onSearchChange(e.currentTarget.value)}
          w={200}
        />
      </Group>
    </Group>
  </Paper>
)
