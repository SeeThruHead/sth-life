import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Text } from "@mantine/core"
import { GroupRow } from "./GroupRow"
import { BudgetTableLayout } from "./BudgetTableLayout"
import type { CategoryGroupView, CategoryRowView } from "../../types"

const makeCategory = (id: string, name: string, sortOrder: number) => ({
  id,
  name,
  group: "grp-1",
  sortOrder,
  hidden: false,
  subCategories: [] as [],
  target: null
})

const defaultGroup: CategoryGroupView = {
  name: "🏠 Fixed Expenses",
  sortOrder: 0,
  hidden: false,
  categories: [
    makeCategory("cat-1", "🏠 Rent", 0),
    makeCategory("cat-2", "🔧 Utilities", 1),
    makeCategory("cat-3", "🛡️ Insurance", 2),
    {
      ...makeCategory("cat-4", "🍽️ Dining Out", 3),
      target: {
        id: "target-1",
        type: "monthly" as const,
        targetAmount: 200,
        dayOfWeek: null,
        dayOfMonth: null,
        targetDate: null,
        nextPeriodBehavior: "set_aside" as const,
        customBehavior: null
      }
    }
  ]
}

const catRows: Record<string, CategoryRowView> = {
  "🏠 Rent": { category: "cat-1", budgeted: 1500, activity: -1500, balance: 0 },
  "🔧 Utilities": { category: "cat-2", budgeted: 200, activity: -120, balance: 80 },
  "🛡️ Insurance": { category: "cat-3", budgeted: 150, activity: 0, balance: 150 },
  "🍽️ Dining Out": { category: "cat-4", budgeted: 150, activity: -175, balance: -25 }
}

const getCategoryRow = (name: string): CategoryRowView | null => catRows[name] ?? null

const negativeCatRows: Record<string, CategoryRowView> = {
  "🏠 Rent": { category: "cat-1", budgeted: 1000, activity: -1500, balance: -500 },
  "🔧 Utilities": { category: "cat-2", budgeted: 100, activity: -200, balance: -100 },
  "🛡️ Insurance": { category: "cat-3", budgeted: 0, activity: -50, balance: -50 },
  "🍽️ Dining Out": { category: "cat-4", budgeted: 100, activity: -250, balance: -150 }
}

const noop = async () => {}
const noopSync = () => {}

const baseArgs = {
  group: defaultGroup,
  month: "2026-02",
  isCollapsed: false,
  onToggle: noopSync,
  getCategoryRow,
  onAssign: noop,
  onAddCategory: noopSync,
  selectedCategoryNames: new Set<string>(),
  onRowClick: noopSync,
  onCheckboxChange: noopSync,
  onGroupCheckboxChange: noopSync
}

const meta: Meta<typeof GroupRow> = {
  title: "Budget/GroupRow",
  component: GroupRow,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof GroupRow>

interface VariantProps {
  label: string
  args:
    | typeof baseArgs
    | (Omit<typeof baseArgs, "getCategoryRow"> & { getCategoryRow: (name: string) => CategoryRowView | null })
}

const Section = ({ label, args }: VariantProps) => (
  <div style={{ marginBottom: 32 }}>
    <Text fw={700} size="lg" mb={8}>
      {label}
    </Text>
    <BudgetTableLayout header>
      <GroupRow {...args} />
    </BudgetTableLayout>
  </div>
)

const variants: VariantProps[] = [
  { label: "Expanded", args: { ...baseArgs } },
  { label: "Collapsed", args: { ...baseArgs, isCollapsed: true } },
  {
    label: "Empty Group",
    args: { ...baseArgs, group: { ...defaultGroup, name: "New Group", categories: [] }, getCategoryRow: () => null }
  },
  {
    label: "All Selected",
    args: { ...baseArgs, selectedCategoryNames: new Set(["🏠 Rent", "🔧 Utilities", "🛡️ Insurance", "🍽️ Dining Out"]) }
  },
  {
    label: "With Selected Categories",
    args: { ...baseArgs, selectedCategoryNames: new Set(["🏠 Rent", "🛡️ Insurance"]) }
  },
  { label: "Negative Balances", args: { ...baseArgs, getCategoryRow: (name: string) => negativeCatRows[name] ?? null } }
]

export const AllStates: Story = {
  render: () => (
    <div>
      {variants.map((v) => (
        <Section key={v.label} {...v} />
      ))}
    </div>
  )
}

export const Interactive: Story = {
  decorators: [
    (Story) => (
      <BudgetTableLayout header>
        <Story />
      </BudgetTableLayout>
    )
  ],
  render: () => {
    const [collapsed, setCollapsed] = useState(false)
    const [selected, setSelected] = useState<Set<string>>(new Set())

    const onCheckboxChange = (category: string) => {
      setSelected((prev) => {
        const next = new Set(prev)

        if (next.has(category)) next.delete(category)
        else next.add(category)

        return next
      })
    }

    const onGroupCheckboxChange = (_group: string, categoryNames: string[]) => {
      setSelected((prev) => {
        const allIn = categoryNames.every((id) => prev.has(id))
        const next = new Set(prev)
        categoryNames.forEach((id) => (allIn ? next.delete(id) : next.add(id)))

        return next
      })
    }

    const onRowClick = (category: string, _shiftKey: boolean) => {
      setSelected(new Set([category]))
    }

    return (
      <GroupRow
        group={defaultGroup}
        month="2026-02"
        isCollapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        getCategoryRow={getCategoryRow}
        onAssign={noop}
        onAddCategory={noopSync}
        selectedCategoryNames={selected}
        onRowClick={onRowClick}
        onCheckboxChange={onCheckboxChange}
        onGroupCheckboxChange={onGroupCheckboxChange}
      />
    )
  }
}
