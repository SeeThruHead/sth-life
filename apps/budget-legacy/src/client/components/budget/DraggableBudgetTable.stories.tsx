import { useState, useCallback } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { DraggableBudgetTable, type DraggableBudgetTableProps } from "./DraggableBudgetTable"
import type { CategoryGroupView, CategoryRowView } from "../../types"

const mockGroups: CategoryGroupView[] = [
  {
    name: "🏠 Bills",
    sortOrder: 0,
    hidden: false,
    categories: [
      { name: "🏠 Rent", group: "grp-1", sortOrder: 0, hidden: false, subCategories: [], target: null },
      { name: "🔧 Utilities", group: "grp-1", sortOrder: 1, hidden: false, subCategories: [], target: null }
    ]
  },
  {
    name: "🍽️ Food",
    sortOrder: 1,
    hidden: false,
    categories: [{ name: "🛒 Groceries", group: "grp-2", sortOrder: 0, hidden: false, subCategories: [], target: null }]
  }
]

const mockCatRows: Record<string, CategoryRowView> = {
  "🏠 Rent": { category: "🏠 Rent", budgeted: 1500, activity: -1500, balance: 0 },
  "🔧 Utilities": { category: "🔧 Utilities", budgeted: 200, activity: -150, balance: 50 },
  "🛒 Groceries": { category: "🛒 Groceries", budgeted: 400, activity: -200, balance: 200 }
}

const meta: Meta<typeof DraggableBudgetTable> = {
  title: "Budget/DraggableBudgetTable",
  component: DraggableBudgetTable,
  tags: ["autodocs"],
  args: {
    month: "2026-02",
    collapsed: new Set<string>(),
    onToggleCollapse: fn(),
    getCategoryRow: (catId: string) => mockCatRows[catId] ?? null,
    onAssign: fn(),
    onAddCategory: fn(),
    selectedCategoryNames: new Set<string>(),
    onRowClick: fn(),
    onCheckboxChange: fn(),
    onGroupCheckboxChange: fn(),
    onReorderGroups: fn(),
    onReorderCategories: fn(),
    onMoveCategory: fn(),
    onToggleAllGroups: fn(),
    onSelectAllCategories: fn(),
    allCategoriesSelected: false,
    allGroupsCollapsed: false
  }
}

export default meta

type Story = StoryObj<typeof DraggableBudgetTable>

export const Empty: Story = {
  args: {
    groups: []
  }
}

export const WithGroupsAndCategories: Story = {
  args: {
    groups: mockGroups
  }
}

export const WithCollapsedGroup: Story = {
  args: {
    groups: mockGroups,
    collapsed: new Set(["🏠 Bills"])
  }
}

export const WithSelectedCategories: Story = {
  args: {
    groups: mockGroups,
    selectedCategoryNames: new Set(["🏠 Rent", "🛒 Groceries"])
  }
}

export const WithFocusedCategory: Story = {
  args: {
    groups: mockGroups,
    focusedCategory: "🏠 Rent"
  }
}

function InteractiveHeaderWrapper(props: DraggableBudgetTableProps) {
  const [allCollapsed, setAllCollapsed] = useState(false)
  const [allSelected, setAllSelected] = useState(false)

  return (
    <DraggableBudgetTable
      {...props}
      allGroupsCollapsed={allCollapsed}
      allCategoriesSelected={allSelected}
      onToggleAllGroups={() => setAllCollapsed((c) => !c)}
      onSelectAllCategories={() => setAllSelected((s) => !s)}
    />
  )
}

export const InteractiveHeader: Story = {
  args: {
    groups: mockGroups
  },
  render: (args) => <InteractiveHeaderWrapper {...args} />
}

function InteractiveDragWrapper(props: DraggableBudgetTableProps) {
  const [groups, setGroups] = useState<CategoryGroupView[]>(props.groups)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const onToggleCollapse = useCallback((name: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)

      if (next.has(name)) next.delete(name)
      else next.add(name)

      return next
    })
  }, [])

  const onReorderGroups = useCallback((groupNames: string[]) => {
    setGroups((prev) => {
      const byName = new Map(prev.map((g) => [g.name, g]))

      return groupNames.map((n) => byName.get(n)!).filter(Boolean)
    })
  }, [])

  const onReorderCategories = useCallback((group: string, categoryNames: string[]) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.name !== group) return g
        const byName = new Map(g.categories.map((c) => [c.name, c]))

        return { ...g, categories: categoryNames.map((n) => byName.get(n)!).filter(Boolean) }
      })
    )
  }, [])

  const onMoveCategory = useCallback((category: string, toGroup: string, newIndex: number) => {
    setGroups((prev) => {
      let movedCat: CategoryGroupView["categories"][0] | undefined

      const without = prev.map((g) => {
        const idx = g.categories.findIndex((c) => c.name === category)

        if (idx === -1) return g
        movedCat = g.categories[idx]

        return { ...g, categories: g.categories.filter((_, i) => i !== idx) }
      })

      if (!movedCat) return prev

      return without.map((g) => {
        if (g.name !== toGroup) return g
        const cats = [...g.categories]
        cats.splice(newIndex, 0, movedCat!)

        return { ...g, categories: cats }
      })
    })
  }, [])

  return (
    <DraggableBudgetTable
      {...props}
      groups={groups}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      onReorderGroups={onReorderGroups}
      onReorderCategories={onReorderCategories}
      onMoveCategory={onMoveCategory}
      getCategoryRow={(cat: string) => mockCatRows[cat] ?? null}
    />
  )
}

export const InteractiveDrag: Story = {
  args: {
    groups: mockGroups
  },
  render: (args) => <InteractiveDragWrapper {...args} />
}
