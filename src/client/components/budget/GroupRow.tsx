import { Table, Group, Text, ActionIcon, Box, Checkbox } from "@mantine/core"
import { IconChevronDown, IconChevronRight, IconPlus } from "@tabler/icons-react"
import type { CategoryGroupView, CategoryRowView } from "../../types"
import { formatDollars } from "../../lib/format"
import { CategoryRow } from "./CategoryRow"
import { BUDGET_CHECKBOX_COL_WIDTH } from "./BudgetTableLayout"

export interface GroupRowProps {
  group: CategoryGroupView
  month: string
  isCollapsed: boolean
  onToggle: () => void
  getCategoryRow: (category: string) => CategoryRowView | null
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  onAddCategory: (group: string) => void
  selectedCategoryNames: Set<string>
  onRowClick: (category: string, shiftKey: boolean) => void
  onCheckboxChange: (category: string) => void
  onGroupCheckboxChange: (group: string, categoryNames: string[]) => void
  onNameClick?: (category: string) => void
  onRenameCategory?: (name: string, newName: string) => Promise<void>
}

export const GroupRow = ({
  group,
  month,
  isCollapsed,
  onToggle,
  getCategoryRow,
  onAssign,
  onAddCategory,
  selectedCategoryNames,
  onRowClick,
  onCheckboxChange,
  onGroupCheckboxChange,
  onNameClick,
  onRenameCategory
}: GroupRowProps) => {
  const groupAssigned = group.categories.reduce((sum, c) => sum + (getCategoryRow(c.name)?.budgeted ?? 0), 0)
  const groupActivity = group.categories.reduce((sum, c) => sum + (getCategoryRow(c.name)?.activity ?? 0), 0)
  const groupBalance = group.categories.reduce((sum, c) => sum + (getCategoryRow(c.name)?.balance ?? 0), 0)

  const groupCatNames = group.categories.map((c) => c.name)
  const allSelected = groupCatNames.length > 0 && groupCatNames.every((n) => selectedCategoryNames.has(n))
  const someSelected = !allSelected && groupCatNames.some((n) => selectedCategoryNames.has(n))

  return (
    <>
      <Table.Tr
        bg="var(--budget-surface-group-bg)"
        h="2.75rem"
        style={{ borderBottom: "1px solid var(--budget-surface-border)" }}
        onClick={onToggle}
        className="group-row"
      >
        <Table.Td w={BUDGET_CHECKBOX_COL_WIDTH} pl={8} pr={0}>
          <Group gap={4} wrap="nowrap">
            <Box w={20} display="flex" style={{ alignItems: "center", justifyContent: "center" }}>
              {isCollapsed ? <IconChevronRight size={16} /> : <IconChevronDown size={16} />}
            </Box>
            <Checkbox
              size="xs"
              checked={allSelected}
              indeterminate={someSelected}
              onChange={(e) => {
                e.stopPropagation()
                onGroupCheckboxChange(group.name, groupCatNames)
              }}
              onClick={(e) => e.stopPropagation()}
            />
          </Group>
        </Table.Td>
        <Table.Td pl={4}>
          <Group gap={4} justify="space-between">
            <Text size="sm" fw={700} tt="uppercase" c="dimmed">
              {group.name}
            </Text>
            <Box className="group-add-btn" style={{ opacity: 0, transition: "opacity 0.15s" }}>
              <ActionIcon
                size="xs"
                variant="subtle"
                c="dimmed"
                onClick={(e) => {
                  e.stopPropagation()
                  onAddCategory(group.name)
                }}
                aria-label={`Add category to ${group.name}`}
              >
                <IconPlus size={12} />
              </ActionIcon>
            </Box>
          </Group>
        </Table.Td>
        <Table.Td ta="right">
          <Text size="sm" fw={600} c="dimmed">
            {formatDollars(groupAssigned)}
          </Text>
        </Table.Td>
        <Table.Td ta="right">
          <Text size="sm" c="dimmed">
            {formatDollars(groupActivity)}
          </Text>
        </Table.Td>
        <Table.Td ta="right" pr={24}>
          <Text size="sm" c="dimmed">
            {formatDollars(groupBalance)}
          </Text>
        </Table.Td>
      </Table.Tr>

      {!isCollapsed &&
        group.categories.map((cat) => (
          <CategoryRow
            key={cat.name}
            category={cat}
            month={month}
            catRow={getCategoryRow(cat.name)}
            onAssign={onAssign}
            selected={selectedCategoryNames.has(cat.name)}
            onRowClick={onRowClick}
            onCheckboxChange={onCheckboxChange}
            onNameClick={onNameClick}
            onRenameCategory={onRenameCategory}
          />
        ))}

      <style>{`
        .group-row:hover .group-add-btn { opacity: 1 !important; }
      `}</style>
    </>
  )
}
