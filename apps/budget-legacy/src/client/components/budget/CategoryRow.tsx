import { useState, forwardRef } from "react"
import { Table, Group, Text, Badge, Tooltip, Popover, Stack, Box, Checkbox, TextInput } from "@mantine/core"
import { IconTarget } from "@tabler/icons-react"
import type { CategoryView, CategoryRowView } from "../../types"
import { formatDollars } from "../../lib/format"
import { MoneyCell } from "./MoneyCell"
import { AvailableBadge } from "./AvailableBadge"
import { TargetProgressBar } from "./TargetProgressBar"
import { BudgetStatusText } from "./BudgetStatusText"

const ROW_HEIGHT = "2.75rem"

export interface CategoryRowProps {
  category: CategoryView
  month: string
  catRow: CategoryRowView | null
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  selected: boolean
  onRowClick: (category: string, shiftKey: boolean) => void
  onCheckboxChange: (category: string) => void
  onNameClick?: (category: string) => void
  onRenameCategory?: (id: string, name: string) => Promise<void>
  activityTransactions?: Array<{ payeeName: string; amount: number }>
  autoFocusAssigned?: boolean
  dragListeners?: Record<string, any>
  dragAttributes?: Record<string, any>
  style?: React.CSSProperties
}

export const CategoryRow = forwardRef<HTMLTableRowElement, CategoryRowProps>(
  (
    {
      category,
      month,
      catRow,
      onAssign,
      selected,
      onRowClick,
      onCheckboxChange,
      onNameClick,
      onRenameCategory,
      activityTransactions,
      autoFocusAssigned,
      dragListeners,
      dragAttributes,
      style: extraStyle
    },
    ref
  ) => {
    const assigned = catRow?.budgeted ?? 0
    const activity = catRow?.activity ?? 0
    const available = catRow?.balance ?? 0
    const [moveMoneyOpen, setMoveMoneyOpen] = useState(false)
    const [activityOpen, setActivityOpen] = useState(false)
    const [renameOpen, setRenameOpen] = useState(false)
    const [editName, setEditName] = useState(category.name)

    const saveAssignment = async (newValue: number) => {
      await onAssign(category.name, month, newValue)
    }

    const handleRename = async () => {
      const trimmed = editName.trim()

      if (trimmed && trimmed !== category.name && onRenameCategory) {
        await onRenameCategory(category.name, trimmed)
      }

      setRenameOpen(false)
    }

    return (
      <Table.Tr
        ref={ref}
        {...(dragAttributes ?? {})}
        {...(dragListeners ?? {})}
        style={{
          height: ROW_HEIGHT,
          maxHeight: ROW_HEIGHT,
          backgroundColor: selected ? "var(--budget-selected-row-bg)" : undefined,
          cursor: undefined,
          overflow: "hidden",
          borderBottom: "1px solid var(--budget-surface-border)",
          ...extraStyle
        }}
        onClick={(e) => onRowClick(category.name, e.shiftKey)}
      >
        <Table.Td w={60} pl={8} pr={0} h={ROW_HEIGHT} style={{ overflow: "hidden" }}>
          <Group gap={4} wrap="nowrap">
            <Box w={20} />
            <Checkbox
              size="xs"
              checked={selected}
              onChange={() => onCheckboxChange(category.name)}
              onClick={(e) => e.stopPropagation()}
            />
          </Group>
        </Table.Td>
        <Table.Td pl={4} h={ROW_HEIGHT} style={{ overflow: "hidden" }}>
          <Stack gap={2} justify="center" h="100%">
            <Group justify="space-between" wrap="nowrap">
              <Group gap={6} wrap="nowrap" style={{ flex: 1, minWidth: "4rem" }}>
                <Popover opened={renameOpen} onChange={setRenameOpen} position="bottom-start" shadow="md" width={220}>
                  <Popover.Target>
                    <Text
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onNameClick?.(category.name)
                        setEditName(category.name)
                        setRenameOpen(true)
                      }}
                      style={{ cursor: "text", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {category.name}
                    </Text>
                  </Popover.Target>
                  <Popover.Dropdown p="xs">
                    <TextInput
                      size="xs"
                      value={editName}
                      onChange={(e) => setEditName(e.currentTarget.value)}
                      onBlur={handleRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename()

                        if (e.key === "Escape") {
                          setRenameOpen(false)
                          setEditName(category.name)
                        }

                        e.stopPropagation()
                      }}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                      styles={{ input: { height: 28, minHeight: 28, fontSize: "var(--mantine-font-size-sm)" } }}
                    />
                  </Popover.Dropdown>
                </Popover>
                {!renameOpen && category.target && (
                  <Tooltip label={`Target: ${formatDollars(category.target.targetAmount)}`}>
                    <IconTarget size={14} color="var(--mantine-color-brand-6)" />
                  </Tooltip>
                )}
                {!renameOpen && category.subCategories.length > 0 && (
                  <Badge size="xs" variant="light" color="brand">
                    {category.subCategories.length}
                  </Badge>
                )}
              </Group>
              {!renameOpen && (
                <Box style={{ flexShrink: 1, minWidth: 0, overflow: "hidden" }}>
                  <BudgetStatusText
                    spent={Math.abs(activity)}
                    available={available}
                    assigned={assigned}
                    targetAmount={category.target?.targetAmount ?? null}
                    targetDate={category.target?.targetDate ?? null}
                  />
                </Box>
              )}
            </Group>
            <TargetProgressBar assigned={assigned} spent={Math.abs(activity)} target={category.target?.targetAmount} />
          </Stack>
        </Table.Td>
        <Table.Td ta="right" h={ROW_HEIGHT} style={{ overflow: "hidden" }}>
          <MoneyCell
            value={assigned}
            onChange={saveAssignment}
            autoFocus={autoFocusAssigned}
            c={assigned === 0 ? "dimmed" : undefined}
          />
        </Table.Td>
        <Table.Td ta="right" h={ROW_HEIGHT} style={{ overflow: "hidden" }}>
          <Popover opened={activityOpen} onChange={setActivityOpen} position="bottom" shadow="md" width={280}>
            <Popover.Target>
              <Text
                size="sm"
                c={activity === 0 ? "dimmed" : undefined}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation()

                  if (activity !== 0) setActivityOpen((o) => !o)
                }}
              >
                {formatDollars(activity)}
              </Text>
            </Popover.Target>
            <Popover.Dropdown p="sm">
              <Text size="sm" fw={600} mb="xs">
                Activity Details
              </Text>
              {activityTransactions && activityTransactions.length > 0 ? (
                <Stack gap={2}>
                  {activityTransactions.map((tx, i) => (
                    <Group key={i} justify="space-between">
                      <Text size="xs" lineClamp={1} style={{ flex: 1 }}>
                        {tx.payeeName || "—"}
                      </Text>
                      <Text
                        size="xs"
                        fw={500}
                        c={tx.amount < 0 ? "var(--budget-danger-color)" : "var(--budget-success-color)"}
                      >
                        {formatDollars(tx.amount)}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              ) : (
                <Text size="xs" c="dimmed">
                  {formatDollars(activity)} in transactions this month
                </Text>
              )}
            </Popover.Dropdown>
          </Popover>
        </Table.Td>
        <Table.Td ta="right" pr={16} h={ROW_HEIGHT} style={{ overflow: "hidden" }}>
          <Popover opened={moveMoneyOpen} onChange={setMoveMoneyOpen} position="bottom-end" shadow="md" width={260}>
            <Popover.Target>
              <Box
                onClick={(e) => {
                  e.stopPropagation()
                  setMoveMoneyOpen((o) => !o)
                }}
                display="inline-block"
                style={{ cursor: "pointer" }}
              >
                <AvailableBadge
                  amount={available}
                  targetMet={
                    category.target
                      ? assigned >= category.target.targetAmount && category.target.targetAmount > 0
                      : undefined
                  }
                  underfunded={
                    category.target
                      ? assigned < category.target.targetAmount && category.target.targetAmount > 0
                      : undefined
                  }
                />
              </Box>
            </Popover.Target>
            <Popover.Dropdown p="sm">
              <Text size="sm" fw={600} mb="xs">
                Move Money
              </Text>
              <Stack gap={4}>
                <Text size="xs" c="dimmed">
                  {available > 0
                    ? `Move ${formatDollars(available)} to another category`
                    : available < 0
                      ? `Cover ${formatDollars(Math.abs(available))} from another category`
                      : "No money to move"}
                </Text>
                <Text size="xs" c="dimmed" fs="italic" mt="xs">
                  (Coming soon — select a category to move money to/from)
                </Text>
              </Stack>
            </Popover.Dropdown>
          </Popover>
        </Table.Td>
      </Table.Tr>
    )
  }
)

CategoryRow.displayName = "CategoryRow"
