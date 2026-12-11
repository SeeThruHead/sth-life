import { useState, useCallback, useMemo } from "react"
import { Box, Text, Divider, Skeleton } from "@mantine/core"
import type {
  CategoryGroupView,
  CategoryView,
  CategoryRowView,
  MonthlyBudgetView,
  BudgetMonthViewData,
  TargetData
} from "../../types"
import { BudgetHeader } from "./BudgetHeader"
import { BudgetQuickFilters, BudgetCategoryFilterBar } from "./BudgetFilterBar"
import { DraggableBudgetTable } from "./DraggableBudgetTable"
import { CategoryInspector } from "./CategoryInspector"

export interface PureBudgetPageProps {
  month: string
  groups: CategoryGroupView[]
  allocations: MonthlyBudgetView[]
  budgetView: BudgetMonthViewData | null
  loading: boolean
  onMonthPrev: () => void
  onMonthNext: () => void
  onAssign: (category: string, month: string, dollars: number) => Promise<void>
  onAddGroup: () => void
  onAddCategory: (group: string) => void
  onBulkAssignUnderfunded?: () => void
  onBulkResetAssigned?: () => void
  onBulkResetAvailable?: () => void
  onRenameCategory?: (id: string, name: string) => Promise<void>
  prevCategoryRows?: CategoryRowView[]
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  onReorderGroups?: (groupNames: string[]) => void
  onReorderCategories?: (group: string, categoryNames: string[]) => void
  onMoveCategory?: (category: string, toGroup: string, newIndex: number) => void
  onSaveTarget: (category: string, data: TargetData) => Promise<void>
  onDeleteTarget: (category: string, targetId: string) => Promise<void>
  // Monthly summary / global inspector callbacks
  monthlyTotalBudgeted?: number
  monthlyTotalActivity?: number
  monthlyTotalAvailable?: number
  onAutoAssignUnderfunded?: () => void
  onAutoAssignLastMonth?: () => void
  onAutoAssignSpentLastMonth?: () => void
  onAutoAssignAverage?: () => void
  onResetAvailable?: () => void
  onResetAssigned?: () => void
  // Selection state — provided by parent
  selectedCategoryNames?: Set<string>
  focusedCategory?: string | null
  onRowClick?: (category: string, shiftKey: boolean) => void
  onCheckboxChange?: (category: string) => void
  onGroupCheckboxChange?: (group: string, categoryNames: string[]) => void
  onNameClick?: (category: string) => void
  onInspectorClose?: () => void
  onToggleAllGroups?: () => void
  onSelectAllCategories?: () => void
  allCategoriesSelected?: boolean
  allGroupsCollapsed?: boolean
}

export const PureBudgetPage = ({
  month,
  groups,
  allocations,
  budgetView,
  loading,
  onMonthPrev,
  onMonthNext,
  onAssign,
  onAddGroup,
  onAddCategory,
  onBulkAssignUnderfunded,
  onBulkResetAssigned,
  onBulkResetAvailable,
  onRenameCategory,
  prevCategoryRows,
  onReorderGroups,
  onReorderCategories,
  onMoveCategory,
  onSaveTarget,
  onDeleteTarget,
  monthlyTotalBudgeted,
  monthlyTotalActivity,
  monthlyTotalAvailable,
  onAutoAssignUnderfunded,
  onAutoAssignLastMonth,
  onAutoAssignSpentLastMonth,
  onAutoAssignAverage,
  onResetAvailable,
  onResetAssigned,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selectedCategoryNames = new Set<string>(),
  focusedCategory = null,
  onRowClick = () => {},
  onCheckboxChange = () => {},
  onGroupCheckboxChange = () => {},
  onNameClick,
  onInspectorClose = () => {},
  onToggleAllGroups,
  onSelectAllCategories,
  allCategoriesSelected,
  allGroupsCollapsed
}: PureBudgetPageProps) => {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)

      return next
    })
  }

  const getCategoryRow = useCallback(
    (category: string): CategoryRowView | null => budgetView?.categories.find((c) => c.category === category) ?? null,
    [budgetView]
  )

  const readyToAssign = budgetView?.readyToAssign ?? null

  const filterCategory = useCallback(
    (cat: CategoryView): boolean => {
      if (searchQuery.trim()) {
        if (!cat.name.toLowerCase().includes(searchQuery.toLowerCase())) return false
      }

      const row = getCategoryRow(cat.name)

      if (!row) return filter === "all"

      switch (filter) {
        case "underfunded":
          return cat.target != null && row.budgeted < cat.target.targetAmount
        case "overspent":
          return row.balance < 0
        case "money-available":
          return row.balance > 0
        default:
          return true
      }
    },
    [filter, searchQuery, getCategoryRow]
  )

  const filteredGroups = groups
    .map((g) => ({
      ...g,
      categories: g.categories.filter(filterCategory)
    }))
    .filter((g) => g.categories.length > 0 || filter === "all")

  const overspentCount = useMemo(() => (budgetView?.categories ?? []).filter((c) => c.balance < 0).length, [budgetView])

  const allCategories = useMemo(() => groups.flatMap((g) => g.categories), [groups])

  const selectedCategories = useMemo(
    () => allCategories.filter((c) => selectedCategoryNames.has(c.name)),
    [allCategories, selectedCategoryNames]
  )

  const selectedRows = useMemo(
    () => selectedCategories.map((c) => getCategoryRow(c.name)).filter(Boolean) as CategoryRowView[],
    [selectedCategories, getCategoryRow]
  )

  const selectedPrevRows = useMemo(
    () => (prevCategoryRows ?? []).filter((r) => selectedCategoryNames.has(r.category)),
    [prevCategoryRows, selectedCategoryNames]
  )

  const selectedAllocations = useMemo(
    () => allocations.filter((a) => a.category && selectedCategoryNames.has(a.category)),
    [allocations, selectedCategoryNames]
  )

  return (
    <Box id="budget-page" h="100%" style={{ display: "flex", flexDirection: "column" }}>
      <BudgetHeader
        month={month}
        readyToAssign={readyToAssign}
        groups={groups}
        categoryRows={budgetView?.categories ?? []}
        prevCategoryRows={prevCategoryRows}
        onMonthPrev={onMonthPrev}
        onMonthNext={onMonthNext}
        onBulkAssignUnderfunded={onBulkAssignUnderfunded}
        onBulkResetAssigned={onBulkResetAssigned}
        onBulkResetAvailable={onBulkResetAvailable}
      />

      <BudgetQuickFilters filter={filter} onFilterChange={setFilter} overspentCount={overspentCount} />

      <Divider />

      <Box style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <Box id="budget-table" style={{ flex: 1, overflow: "auto" }}>
          <BudgetCategoryFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onAddGroup={onAddGroup}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={onUndo}
            onRedo={onRedo}
          />
          <Divider />
          {loading ? (
            <Box p="sm" data-testid="budget-loading-skeleton">
              {/* Group skeleton */}
              <Skeleton height="2.75rem" radius="sm" mb="xs" />
              {/* Category row skeletons */}
              <Skeleton height="2.75rem" radius="sm" mb="xs" ml="md" />
              <Skeleton height="2.75rem" radius="sm" mb="xs" ml="md" />
              {/* Second group skeleton */}
              <Skeleton height="2.75rem" radius="sm" mb="xs" mt="sm" />
              <Skeleton height="2.75rem" radius="sm" mb="xs" ml="md" />
              <Skeleton height="2.75rem" radius="sm" mb="xs" ml="md" />
            </Box>
          ) : (
            <>
              <DraggableBudgetTable
                groups={filteredGroups}
                month={month}
                collapsed={collapsed}
                onToggleCollapse={toggleGroup}
                getCategoryRow={getCategoryRow}
                onAssign={onAssign}
                onAddCategory={onAddCategory}
                selectedCategoryNames={selectedCategoryNames}
                onRowClick={onRowClick}
                onCheckboxChange={onCheckboxChange}
                onGroupCheckboxChange={onGroupCheckboxChange}
                onNameClick={onNameClick}
                onRenameCategory={onRenameCategory}
                onReorderGroups={onReorderGroups ?? (() => {})}
                onReorderCategories={onReorderCategories ?? (() => {})}
                onMoveCategory={onMoveCategory ?? (() => {})}
                focusedCategory={focusedCategory}
                onToggleAllGroups={onToggleAllGroups}
                onSelectAllCategories={onSelectAllCategories}
                allCategoriesSelected={allCategoriesSelected}
                allGroupsCollapsed={allGroupsCollapsed}
              />
            </>
          )}
          {filteredGroups.length === 0 && !loading && (
            <Box py="xl" ta="center">
              <Text c="dimmed">
                {filter !== "all" || searchQuery
                  ? "No categories match the current filter."
                  : "No categories yet. Add a category group to get started."}
              </Text>
            </Box>
          )}
        </Box>

        <Box style={{ width: 360, flexShrink: 0 }}>
          <CategoryInspector
            categories={selectedCategories}
            catRows={selectedRows}
            prevCatRows={selectedPrevRows}
            allocations={selectedAllocations}
            month={month}
            onClose={onInspectorClose}
            onSaveTarget={onSaveTarget}
            onDeleteTarget={onDeleteTarget}
            onAssignCategory={onAssign}
            monthlyTotalBudgeted={monthlyTotalBudgeted}
            monthlyTotalActivity={monthlyTotalActivity}
            monthlyTotalAvailable={monthlyTotalAvailable}
            onAutoAssignUnderfunded={onAutoAssignUnderfunded}
            onAutoAssignLastMonth={onAutoAssignLastMonth}
            onAutoAssignSpentLastMonth={onAutoAssignSpentLastMonth}
            onAutoAssignAverage={onAutoAssignAverage}
            onResetAvailable={onResetAvailable}
            onResetAssigned={onResetAssigned}
          />
        </Box>
      </Box>
    </Box>
  )
}
