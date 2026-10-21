import { TextInput, Button, ActionIcon, Tooltip, Box, Group } from "@mantine/core"
import { IconSearch, IconPlus, IconArrowBackUp, IconArrowForwardUp, IconAlertTriangle } from "@tabler/icons-react"

export interface BudgetQuickFiltersProps {
  filter: string
  onFilterChange: (value: string) => void
  overspentCount?: number
}

export const BudgetQuickFilters = ({ filter, onFilterChange, overspentCount }: BudgetQuickFiltersProps) => {
  const showOverspent = overspentCount != null && overspentCount > 0

  return (
    <Box px="lg" py={6} style={{ flexShrink: 0 }}>
      <Group gap={4}>
        <Button
          size="xs"
          variant={filter === "all" ? "outline" : "light"}
          color={filter === "all" ? undefined : "gray"}
          onClick={() => onFilterChange("all")}
        >
          All
        </Button>
        {showOverspent && (
          <Button
            size="xs"
            variant={filter === "overspent" ? "outline" : "light"}
            color="red"
            leftSection={<IconAlertTriangle size={14} />}
            onClick={() => onFilterChange("overspent")}
          >
            {overspentCount} Overspent
          </Button>
        )}
        <Button
          size="xs"
          variant={filter === "underfunded" ? "outline" : "light"}
          color={filter === "underfunded" ? undefined : "gray"}
          onClick={() => onFilterChange("underfunded")}
        >
          Underfunded
        </Button>
        <Button
          size="xs"
          variant={filter === "money-available" ? "outline" : "light"}
          color={filter === "money-available" ? undefined : "gray"}
          onClick={() => onFilterChange("money-available")}
        >
          Money Available
        </Button>
      </Group>
    </Box>
  )
}

export interface BudgetCategoryFilterBarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  onAddGroup: () => void
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
}

export const BudgetCategoryFilterBar = ({
  searchQuery,
  onSearchChange,
  onAddGroup,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}: BudgetCategoryFilterBarProps) => (
  <Box px="sm" py={6} bd="0 0 1px 0 solid var(--budget-surface-border)" style={{ flexShrink: 0 }}>
    <Group gap="sm">
      <TextInput
        size="xs"
        placeholder="Filter categories..."
        leftSection={<IconSearch size={14} />}
        value={searchQuery}
        onChange={(e) => onSearchChange(e.currentTarget.value)}
        w={200}
      />
      <Button size="xs" variant="subtle" leftSection={<IconPlus size={14} />} onClick={onAddGroup} color="brand">
        Category Group
      </Button>
      <Box style={{ flex: 1 }} />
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
  </Box>
)

// Backward-compatible combined component
export interface BudgetFilterBarProps {
  filter: string
  onFilterChange: (value: string) => void
  searchQuery: string
  onSearchChange: (value: string) => void
  onAddGroup: () => void
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  overspentCount?: number
}

export const BudgetFilterBar = ({
  filter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  onAddGroup,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  overspentCount
}: BudgetFilterBarProps) => (
  <>
    <BudgetQuickFilters filter={filter} onFilterChange={onFilterChange} overspentCount={overspentCount} />
    <BudgetCategoryFilterBar
      searchQuery={searchQuery}
      onSearchChange={onSearchChange}
      onAddGroup={onAddGroup}
      canUndo={canUndo}
      canRedo={canRedo}
      onUndo={onUndo}
      onRedo={onRedo}
    />
  </>
)
