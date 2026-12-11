/**
 * Shared interactive state hook for budget story renders.
 * Story infrastructure only — NOT exported from index.ts.
 */
import { useState, useCallback } from "react"
import type {
  CategoryGroupView,
  CategoryRowView,
  BudgetMonthViewData,
  MonthlyBudgetView,
  TargetData
} from "../../types"
import {
  interactiveGroups,
  interactiveCatRows,
  interactivePrevCatRows,
  MONTHS,
  computeReadyToAssign
} from "./budgetStoryData"

export function useBudgetStoryState() {
  const [monthIdx, setMonthIdx] = useState(4) // 2026-02
  const [groups, setGroups] = useState<CategoryGroupView[]>(interactiveGroups)
  const [catRows, setCatRows] = useState<CategoryRowView[]>(interactiveCatRows)
  const [selectedCategoryNames, setSelectedCategoryNames] = useState<Set<string>>(new Set())
  const [focusedCategory, setFocusedCategory] = useState<string | null>(null)

  const month = MONTHS[monthIdx] ?? "2026-02"

  const budgetView: BudgetMonthViewData = {
    month,
    readyToAssign: computeReadyToAssign(catRows),
    categories: catRows
  }

  const monthlyTotalBudgeted = catRows.reduce((s, r) => s + r.budgeted, 0)
  const monthlyTotalActivity = catRows.reduce((s, r) => s + r.activity, 0)
  const monthlyTotalAvailable = catRows.reduce((s, r) => s + r.balance, 0)

  const allocations: MonthlyBudgetView[] = catRows.map((r, i) => ({
    budgetId: `b-${i}`,
    category: r.category,
    subCategory: null,
    month,
    assigned: r.budgeted
  }))

  const allCategoryNames = groups.flatMap((g) => g.categories.map((c) => c.name))

  const allCategoriesSelected =
    allCategoryNames.length > 0 && allCategoryNames.every((n) => selectedCategoryNames.has(n))

  const onSelectAllCategories = useCallback(() => {
    setSelectedCategoryNames((prev) => {
      const allNames = groups.flatMap((g) => g.categories.map((c) => c.name))
      const allSelected = allNames.length > 0 && allNames.every((n) => prev.has(n))

      return allSelected ? new Set<string>() : new Set(allNames)
    })
  }, [groups])

  const onRowClick = useCallback(
    (category: string, shiftKey: boolean) => {
      if (shiftKey) {
        setSelectedCategoryNames((prev) => {
          const prevArr = Array.from(prev)
          const anchor = prevArr.length > 0 ? prevArr[0]! : category
          const anchorIdx = allCategoryNames.indexOf(anchor)
          const targetIdx = allCategoryNames.indexOf(category)

          if (anchorIdx === -1 || targetIdx === -1) return new Set([category])
          const start = Math.min(anchorIdx, targetIdx)
          const end = Math.max(anchorIdx, targetIdx)

          return new Set(allCategoryNames.slice(start, end + 1))
        })
      } else {
        setSelectedCategoryNames(new Set([category]))
        setFocusedCategory(category)
      }
    },
    [allCategoryNames]
  )

  const onCheckboxChange = useCallback((category: string) => {
    setSelectedCategoryNames((prev) => {
      const next = new Set(prev)
      next.has(category) ? next.delete(category) : next.add(category)

      return next
    })
  }, [])

  const onGroupCheckboxChange = useCallback((_group: string, categoryNames: string[]) => {
    setSelectedCategoryNames((prev) => {
      const allSelected = categoryNames.every((n) => prev.has(n))
      const next = new Set(prev)

      if (allSelected) {
        categoryNames.forEach((n) => next.delete(n))
      } else {
        categoryNames.forEach((n) => next.add(n))
      }

      return next
    })
  }, [])

  const onInspectorClose = useCallback(() => {
    setSelectedCategoryNames(new Set())
  }, [])

  const onAssign = useCallback(async (category: string, _month: string, dollars: number) => {
    setCatRows((prev) =>
      prev.map((r) => {
        if (r.category !== category) return r
        const diff = dollars - r.budgeted

        return { ...r, budgeted: dollars, balance: r.balance + diff }
      })
    )
  }, [])

  const onMonthPrev = useCallback(() => setMonthIdx((i) => Math.max(0, i - 1)), [])
  const onMonthNext = useCallback(() => setMonthIdx((i) => Math.min(MONTHS.length - 1, i + 1)), [])

  const onRenameCategory = useCallback(async (oldName: string, newName: string) => {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        categories: g.categories.map((c) => (c.name === oldName ? { ...c, name: newName } : c))
      }))
    )
  }, [])

  const onReorderGroups = useCallback((groupNames: string[]) => {
    setGroups((prev) => {
      const map = new Map(prev.map((g) => [g.name, g]))

      return groupNames.map((name, i) => {
        const g = map.get(name)!

        return { ...g, sortOrder: i }
      })
    })
  }, [])

  const onReorderCategories = useCallback((group: string, categoryNames: string[]) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.name !== group) return g
        const map = new Map(g.categories.map((c) => [c.name, c]))

        return {
          ...g,
          categories: categoryNames.map((name, i) => ({ ...map.get(name)!, sortOrder: i }))
        }
      })
    )
  }, [])

  const onMoveCategory = useCallback((category: string, toGroup: string, newIndex: number) => {
    setGroups((prev) => {
      let movingCat: CategoryGroupView["categories"][0] | null = null

      const without = prev.map((g) => ({
        ...g,
        categories: g.categories.filter((c) => {
          if (c.name === category) {
            movingCat = c

            return false
          }

          return true
        })
      }))

      if (!movingCat) return prev

      return without.map((g) => {
        if (g.name !== toGroup) return g
        const cats = [...g.categories]
        cats.splice(newIndex, 0, { ...movingCat!, group: toGroup })

        return { ...g, categories: cats.map((c, i) => ({ ...c, sortOrder: i })) }
      })
    })
  }, [])

  const onBulkAssignUnderfunded = useCallback(() => {
    setCatRows((prev) => {
      const allCats = groups.flatMap((g) => g.categories)

      return prev.map((r) => {
        const cat = allCats.find((c) => c.name === r.category)

        if (!cat?.target) return r
        const needed = cat.target.targetAmount

        if (r.budgeted >= needed) return r
        const diff = needed - r.budgeted

        return { ...r, budgeted: needed, balance: r.balance + diff }
      })
    })
  }, [groups])

  const onBulkResetAssigned = useCallback(() => {
    setCatRows((prev) => prev.map((r) => ({ ...r, balance: r.balance - r.budgeted, budgeted: 0 })))
  }, [])

  const onBulkResetAvailable = useCallback(() => {
    setCatRows((prev) => prev.map((r) => ({ ...r, balance: 0 })))
  }, [])

  const onSaveTarget = useCallback(async (category: string, data: TargetData) => {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        categories: g.categories.map((c) => {
          if (c.name !== category) return c

          return {
            ...c,
            target: {
              id: c.target?.id ?? `t-${category}`,
              type: data.type,
              targetAmount: data.amount,
              dayOfWeek: data.type === "weekly" ? data.dayOfWeek : null,
              dayOfMonth: data.type === "monthly" ? data.dayOfMonth : null,
              targetDate: data.type === "yearly" ? (data.targetDate as Date).toISOString().slice(0, 10) : null,
              nextPeriodBehavior: "nextPeriodBehavior" in data ? data.nextPeriodBehavior : null,
              customBehavior: data.type === "custom" ? data.customBehavior : null
            }
          }
        })
      }))
    )
  }, [])

  const onDeleteTarget = useCallback(async (category: string, _targetId: string) => {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        categories: g.categories.map((c) => (c.name === category ? { ...c, target: null } : c))
      }))
    )
  }, [])

  return {
    month,
    groups,
    allocations,
    budgetView,
    prevCategoryRows: interactivePrevCatRows,
    selectedCategoryNames,
    focusedCategory,
    allCategoriesSelected,
    monthlyTotalBudgeted,
    monthlyTotalActivity,
    monthlyTotalAvailable,
    onSelectAllCategories,
    onRowClick,
    onCheckboxChange,
    onGroupCheckboxChange,
    onInspectorClose,
    onAssign,
    onMonthPrev,
    onMonthNext,
    onRenameCategory,
    onReorderGroups,
    onReorderCategories,
    onMoveCategory,
    onBulkAssignUnderfunded,
    onBulkResetAssigned,
    onBulkResetAvailable,
    onSaveTarget,
    onDeleteTarget
  }
}
