import { useState, useCallback, useMemo } from "react"
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor as LibPointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent
} from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Table, Group, Text, Box, Checkbox, ActionIcon } from "@mantine/core"
import { IconChevronDown, IconChevronRight, IconPlus } from "@tabler/icons-react"
import type { CategoryGroupView, CategoryRowView } from "../../types"
import { formatDollars } from "../../lib/format"
import { CategoryRow } from "./CategoryRow"
import {
  BUDGET_CHECKBOX_COL_WIDTH,
  BUDGET_ASSIGNED_COL_WIDTH,
  BUDGET_ACTIVITY_COL_WIDTH,
  BUDGET_AVAILABLE_COL_WIDTH
} from "./BudgetTableLayout"

// ─── Types ────────────────────────────────────────────────────

export interface DraggableBudgetTableProps {
  groups: CategoryGroupView[]
  month: string
  collapsed: Set<string>
  onToggleCollapse: (name: string) => void
  getCategoryRow: (category: string) => CategoryRowView | null
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  onAddCategory: (group: string) => void
  selectedCategoryNames: Set<string>
  onRowClick: (category: string, shiftKey: boolean) => void
  onCheckboxChange: (category: string) => void
  onGroupCheckboxChange: (group: string, categoryNames: string[]) => void
  onNameClick?: (category: string) => void
  onRenameCategory?: (name: string, newName: string) => Promise<void>
  onReorderGroups: (groupNames: string[]) => void
  onReorderCategories: (group: string, categoryNames: string[]) => void
  onMoveCategory: (category: string, toGroup: string, newIndex: number) => void
  focusedCategory?: string | null
  onToggleAllGroups?: () => void
  onSelectAllCategories?: () => void
  allCategoriesSelected?: boolean
  allGroupsCollapsed?: boolean
}

class RowPointerSensor extends LibPointerSensor {
  static activators = [
    {
      eventName: "onPointerDown" as const,
      handler: ({ nativeEvent: event }: { nativeEvent: PointerEvent }) => {
        if (event.button !== 0) return false

        if (event.ctrlKey || event.metaKey || event.altKey) return false

        return true
      }
    }
  ]
}

// ─── Drag ID helpers ──────────────────────────────────────────

function parseDragId(
  id: string
):
  | { type: "group"; itemName: string; groupName: undefined }
  | { type: "category"; itemName: string; groupName: string } {
  if (id.startsWith("group:")) return { type: "group", itemName: id.slice(6), groupName: undefined }
  const parts = id.split(":")

  return { type: "category", itemName: parts[2]!, groupName: parts[1]! }
}

function groupDragId(name: string) {
  return `group:${name}`
}

function categoryDragId(groupName: string, catName: string) {
  return `category:${groupName}:${catName}`
}

// ─── Sortable Group Row ───────────────────────────────────────

function SortableGroupRow({
  group,
  isCollapsed,
  onToggle,
  groupAssigned,
  groupActivity,
  groupBalance,
  selectedCategoryNames,
  onGroupCheckboxChange,
  isDraggingGroups,
  onAddCategory
}: {
  group: CategoryGroupView
  isCollapsed: boolean
  onToggle: () => void
  groupAssigned: number
  groupActivity: number
  groupBalance: number
  selectedCategoryNames: Set<string>
  onGroupCheckboxChange: (group: string, categoryNames: string[]) => void
  isDraggingGroups: boolean
  onAddCategory: (group: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: groupDragId(group.name),
    data: { type: "group", groupName: group.name }
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1
  }

  const groupCatNames = group.categories.map((c) => c.name)
  const allSelected = groupCatNames.length > 0 && groupCatNames.every((n) => selectedCategoryNames.has(n))
  const someSelected = !allSelected && groupCatNames.some((n) => selectedCategoryNames.has(n))

  return (
    <Table.Tr
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      bg="var(--budget-surface-group-bg)"
      h="2.75rem"
      style={{ ...style, borderBottom: "1px solid var(--budget-surface-border)" }}
      onClick={onToggle}
      className="group-row"
    >
      <Table.Td w={BUDGET_CHECKBOX_COL_WIDTH} pl={8} pr={0}>
        <Group gap={4} wrap="nowrap">
          <Box w={20} display="flex" style={{ alignItems: "center", justifyContent: "center" }}>
            {isCollapsed || isDraggingGroups ? <IconChevronRight size={16} /> : <IconChevronDown size={16} />}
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
          {!isDraggingGroups && (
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
          )}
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
  )
}

// ─── Sortable Category Wrapper ────────────────────────────────

function SortableCategoryWrapper({
  category,
  groupName,
  month,
  catRow,
  onAssign,
  selected,
  onRowClick,
  onCheckboxChange,
  onNameClick,
  onRenameCategory,
  autoFocusAssigned
}: {
  category: CategoryGroupView["categories"][0]
  groupName: string
  month: string
  catRow: CategoryRowView | null
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  selected: boolean
  onRowClick: (category: string, shiftKey: boolean) => void
  onCheckboxChange: (category: string) => void
  onNameClick?: (category: string) => void
  onRenameCategory?: (name: string, newName: string) => Promise<void>
  autoFocusAssigned?: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: categoryDragId(groupName, category.name),
    data: { type: "category", groupName, categoryName: category.name }
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1
  }

  return (
    <CategoryRow
      ref={setNodeRef}
      style={style}
      category={category}
      month={month}
      catRow={catRow}
      onAssign={onAssign}
      selected={selected}
      onRowClick={onRowClick}
      onCheckboxChange={onCheckboxChange}
      onNameClick={onNameClick}
      onRenameCategory={onRenameCategory}
      autoFocusAssigned={autoFocusAssigned}
      dragListeners={listeners}
      dragAttributes={attributes}
    />
  )
}

// ─── Main Component ───────────────────────────────────────────

export function DraggableBudgetTable({
  groups,
  month,
  collapsed,
  onToggleCollapse,
  getCategoryRow,
  onAssign,
  onAddCategory,
  selectedCategoryNames,
  onRowClick,
  onCheckboxChange,
  onGroupCheckboxChange,
  onNameClick,
  onRenameCategory,
  onReorderGroups,
  onReorderCategories,
  onMoveCategory,
  focusedCategory,
  onToggleAllGroups,
  onSelectAllCategories,
  allCategoriesSelected,
  allGroupsCollapsed
}: DraggableBudgetTableProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isDraggingGroup, setIsDraggingGroup] = useState(false)
  const sensors = useSensors(useSensor(RowPointerSensor, { activationConstraint: { distance: 5 } }))

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const id = event.active.id as string
    setActiveId(id)
    const parsed = parseDragId(id)

    if (parsed.type === "group") {
      setIsDraggingGroup(true)
    }
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event

      if (isDraggingGroup) {
        setIsDraggingGroup(false)
      }

      setActiveId(null)

      if (!over || active.id === over.id) return

      const activeParsed = parseDragId(active.id as string)
      const overParsed = parseDragId(over.id as string)

      if (activeParsed.type === "group" && overParsed.type === "group") {
        const oldIndex = groups.findIndex((g) => g.name === activeParsed.itemName)
        const newIndex = groups.findIndex((g) => g.name === overParsed.itemName)

        if (oldIndex !== -1 && newIndex !== -1) {
          onReorderGroups(
            arrayMove(
              groups.map((g) => g.name),
              oldIndex,
              newIndex
            )
          )
        }
      } else if (activeParsed.type === "category") {
        const fromGroupName = activeParsed.groupName!
        const catName = activeParsed.itemName

        if (overParsed.type === "category") {
          const toGroupName = overParsed.groupName!

          if (fromGroupName === toGroupName) {
            const group = groups.find((g) => g.name === fromGroupName)

            if (group) {
              const catNames = group.categories.map((c) => c.name)
              const oldIdx = catNames.indexOf(catName)
              const newIdx = catNames.indexOf(overParsed.itemName)

              if (oldIdx !== -1 && newIdx !== -1) {
                onReorderCategories(fromGroupName, arrayMove(catNames, oldIdx, newIdx))
              }
            }
          } else {
            const toGroup = groups.find((g) => g.name === toGroupName)

            if (toGroup) {
              const toIdx = toGroup.categories.findIndex((c) => c.name === overParsed.itemName)
              onMoveCategory(catName, toGroupName, toIdx >= 0 ? toIdx : toGroup.categories.length)
            }
          }
        } else if (overParsed.type === "group") {
          const toGroupName = overParsed.itemName

          if (fromGroupName !== toGroupName) {
            const toGroup = groups.find((g) => g.name === toGroupName)
            onMoveCategory(catName, toGroupName, toGroup?.categories.length ?? 0)
          }
        }
      }
    },
    [groups, isDraggingGroup, onReorderGroups, onReorderCategories, onMoveCategory]
  )

  const allSortableIds = useMemo(() => {
    const ids: string[] = []

    for (const g of groups) {
      ids.push(groupDragId(g.name))

      if (!collapsed.has(g.name) && !isDraggingGroup) {
        for (const c of g.categories) {
          ids.push(categoryDragId(g.name, c.name))
        }
      }
    }

    return ids
  }, [groups, collapsed, isDraggingGroup])

  const activeItem = useMemo(() => {
    if (!activeId) return null
    const parsed = parseDragId(activeId)

    if (parsed.type === "group")
      return { kind: "group" as const, group: groups.find((g) => g.name === parsed.itemName)! }

    for (const g of groups) {
      const cat = g.categories.find((c) => c.name === parsed.itemName)

      if (cat) return { kind: "category" as const, category: cat }
    }

    return null
  }, [activeId, groups])

  const effectiveCollapsed = useMemo(() => {
    if (isDraggingGroup) return new Set(groups.map((g) => g.name))

    return collapsed
  }, [isDraggingGroup, collapsed, groups])

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={allSortableIds} strategy={verticalListSortingStrategy}>
        <Table horizontalSpacing="sm" verticalSpacing={4} style={{ tableLayout: "fixed" }}>
          <Table.Thead>
            <Table.Tr h="2.75rem" bd="0 0 2px 0 solid var(--budget-surface-border-strong)">
              <Table.Th w={BUDGET_CHECKBOX_COL_WIDTH} pl={8} pr={0}>
                <Group gap={4} wrap="nowrap">
                  <Box
                    w={20}
                    display="flex"
                    style={{ alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                    onClick={() => onToggleAllGroups?.()}
                  >
                    {allGroupsCollapsed ? <IconChevronRight size={16} /> : <IconChevronDown size={16} />}
                  </Box>
                  <Checkbox
                    size="xs"
                    checked={allCategoriesSelected ?? false}
                    onChange={() => onSelectAllCategories?.()}
                  />
                </Group>
              </Table.Th>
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
          <Table.Tbody>
            {groups.map((group) => {
              const groupAssigned = group.categories.reduce(
                (sum, c) => sum + (getCategoryRow(c.name)?.budgeted ?? 0),
                0
              )

              const groupActivity = group.categories.reduce(
                (sum, c) => sum + (getCategoryRow(c.name)?.activity ?? 0),
                0
              )

              const groupBalance = group.categories.reduce((sum, c) => sum + (getCategoryRow(c.name)?.balance ?? 0), 0)
              const showCategories = !effectiveCollapsed.has(group.name)

              return (
                <SortableGroupAndCategories
                  key={group.name}
                  group={group}
                  isCollapsed={effectiveCollapsed.has(group.name)}
                  onToggle={() => onToggleCollapse(group.name)}
                  groupAssigned={groupAssigned}
                  groupActivity={groupActivity}
                  groupBalance={groupBalance}
                  selectedCategoryNames={selectedCategoryNames}
                  onGroupCheckboxChange={onGroupCheckboxChange}
                  isDraggingGroups={isDraggingGroup}
                  onAddCategory={onAddCategory}
                  showCategories={showCategories}
                  month={month}
                  getCategoryRow={getCategoryRow}
                  onAssign={onAssign}
                  onRowClick={onRowClick}
                  onCheckboxChange={onCheckboxChange}
                  onNameClick={onNameClick}
                  onRenameCategory={onRenameCategory}
                  focusedCategory={focusedCategory}
                />
              )
            })}
          </Table.Tbody>
        </Table>
      </SortableContext>

      <DragOverlay dropAnimation={null}>
        {activeItem && activeItem.kind === "group" && (
          <Table
            style={{
              tableLayout: "fixed",
              backgroundColor: "var(--budget-header-bg)",
              boxShadow: `0 4px 12px var(--budget-shadow)`,
              borderRadius: 4
            }}
          >
            <Table.Tbody>
              <Table.Tr style={{ backgroundColor: "var(--budget-surface-group-bg)" }}>
                <Table.Td style={{ width: BUDGET_CHECKBOX_COL_WIDTH }} />
                <Table.Td>
                  <Text size="sm" fw={700} tt="uppercase" c="dimmed">
                    {activeItem.group.name}
                  </Text>
                </Table.Td>
                <Table.Td />
                <Table.Td />
                <Table.Td />
              </Table.Tr>
            </Table.Tbody>
          </Table>
        )}
        {activeItem && activeItem.kind === "category" && (
          <Table
            style={{
              tableLayout: "fixed",
              backgroundColor: "var(--budget-header-bg)",
              boxShadow: `0 4px 12px var(--budget-shadow)`,
              borderRadius: 4
            }}
          >
            <Table.Tbody>
              <Table.Tr>
                <Table.Td style={{ width: BUDGET_CHECKBOX_COL_WIDTH }} />
                <Table.Td>
                  <Text size="sm">{activeItem.category.name}</Text>
                </Table.Td>
                <Table.Td />
                <Table.Td />
                <Table.Td />
              </Table.Tr>
            </Table.Tbody>
          </Table>
        )}
      </DragOverlay>

      <style>{`
        .group-row:hover .group-add-btn { opacity: 1 !important; }
      `}</style>
    </DndContext>
  )
}

function SortableGroupAndCategories({
  group,
  isCollapsed,
  onToggle,
  groupAssigned,
  groupActivity,
  groupBalance,
  selectedCategoryNames,
  onGroupCheckboxChange,
  isDraggingGroups,
  onAddCategory,
  showCategories,
  month,
  getCategoryRow,
  onAssign,
  onRowClick,
  onCheckboxChange,
  onNameClick,
  onRenameCategory,
  focusedCategory
}: {
  group: CategoryGroupView
  isCollapsed: boolean
  onToggle: () => void
  groupAssigned: number
  groupActivity: number
  groupBalance: number
  selectedCategoryNames: Set<string>
  onGroupCheckboxChange: (group: string, categoryNames: string[]) => void
  isDraggingGroups: boolean
  onAddCategory: (group: string) => void
  showCategories: boolean
  month: string
  getCategoryRow: (category: string) => CategoryRowView | null
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  onRowClick: (category: string, shiftKey: boolean) => void
  onCheckboxChange: (category: string) => void
  onNameClick?: (category: string) => void
  onRenameCategory?: (name: string, newName: string) => Promise<void>
  focusedCategory?: string | null
}) {
  return (
    <>
      <SortableGroupRow
        group={group}
        isCollapsed={isCollapsed}
        onToggle={onToggle}
        groupAssigned={groupAssigned}
        groupActivity={groupActivity}
        groupBalance={groupBalance}
        selectedCategoryNames={selectedCategoryNames}
        onGroupCheckboxChange={onGroupCheckboxChange}
        isDraggingGroups={isDraggingGroups}
        onAddCategory={onAddCategory}
      />
      {showCategories &&
        group.categories.map((cat) => (
          <SortableCategoryWrapper
            key={cat.name}
            category={cat}
            groupName={group.name}
            month={month}
            catRow={getCategoryRow(cat.name)}
            onAssign={onAssign}
            selected={selectedCategoryNames.has(cat.name)}
            onRowClick={onRowClick}
            onCheckboxChange={onCheckboxChange}
            onNameClick={onNameClick}
            onRenameCategory={onRenameCategory}
            autoFocusAssigned={focusedCategory === cat.name}
          />
        ))}
    </>
  )
}
