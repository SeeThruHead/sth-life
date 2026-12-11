import type { Meta, StoryObj } from "@storybook/react-vite"
import { Box, Text, Table } from "@mantine/core"
import { CategoryRow } from "./CategoryRow"
import { BudgetTableLayout } from "./BudgetTableLayout"
import type { CategoryView, CategoryRowView } from "../../types"

const noop = async () => {}

const meta: Meta<typeof CategoryRow> = {
  title: "Budget/CategoryRow",
  component: CategoryRow,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof CategoryRow>

/* ── helpers for AllStates ───────────────────────────────── */

const makeTarget = (amount: number, targetDate: string | null = null): CategoryView["target"] => ({
  id: `t-${amount}-${targetDate ?? "none"}`,
  type: targetDate ? "custom" : "monthly",
  targetAmount: amount,
  dayOfWeek: null,
  dayOfMonth: null,
  targetDate,
  nextPeriodBehavior: null,
  customBehavior: targetDate ? "set_aside" : null
})

interface RowSpec {
  name: string
  assigned: number
  activity: number
  balance: number
  target?: number
  targetDate?: string
  selected?: boolean
  subCategories?: CategoryView["subCategories"]
}

const row = (spec: RowSpec): { category: CategoryView; catRow: CategoryRowView; selected: boolean } => ({
  category: {
    name: spec.name,
    group: "grp-all",
    sortOrder: 0,
    hidden: false,
    subCategories: spec.subCategories ?? [],
    target: spec.target != null ? makeTarget(spec.target, spec.targetDate ?? null) : null
  },
  catRow: {
    category: spec.name,
    budgeted: spec.assigned,
    activity: spec.activity,
    balance: spec.balance
  },
  selected: spec.selected ?? false
})

interface Section {
  label: string
  rows: RowSpec[]
}

const sections: Section[] = [
  {
    label: "No Target",
    rows: [
      { name: "1️⃣  Zero everything", assigned: 0, activity: 0, balance: 0 },
      { name: "2️⃣  Assigned $500, No Activity", assigned: 500, activity: 0, balance: 500 },
      { name: "3️⃣  Partially spent ($200 of $500)", assigned: 500, activity: -200, balance: 300 },
      { name: "4️⃣  Fully spent ($500 of $500)", assigned: 500, activity: -500, balance: 0 },
      { name: "5️⃣  Overspent ($800 of $500)", assigned: 500, activity: -800, balance: -300 },
      { name: "6️⃣  Overspent, zero assigned", assigned: 0, activity: -175, balance: -175 }
    ]
  },
  {
    label: "With Monthly Target",
    rows: [
      { name: "7️⃣  Target $500, assigned $100, no activity", assigned: 100, activity: 0, balance: 100, target: 500 },
      { name: "8️⃣  Target $500, assigned $300, spent $100", assigned: 300, activity: -100, balance: 200, target: 500 },
      { name: "9️⃣  Fully funded $500, no activity", assigned: 500, activity: 0, balance: 500, target: 500 },
      { name: "🔟  Fully funded $500, spent $200", assigned: 500, activity: -200, balance: 300, target: 500 },
      { name: "1️⃣1️⃣  Fully funded $500, fully spent", assigned: 500, activity: -500, balance: 0, target: 500 },
      { name: "1️⃣2️⃣  Funded $500, overspent ($700)", assigned: 500, activity: -700, balance: -200, target: 500 },
      { name: "1️⃣3️⃣  Overfunded ($700 of $500 target)", assigned: 700, activity: 0, balance: 700, target: 500 }
    ]
  },
  {
    label: "With Target + Date",
    rows: [
      {
        name: "1️⃣4️⃣  Underfunded w/ date ($100 of $500 by Feb 28)",
        assigned: 100,
        activity: 0,
        balance: 100,
        target: 500,
        targetDate: "2026-02-28"
      }
    ]
  },
  {
    label: "Selection State",
    rows: [
      {
        name: "1️⃣5️⃣  Selected row (assigned $400, spent $150)",
        assigned: 400,
        activity: -150,
        balance: 250,
        selected: true
      }
    ]
  },
  {
    label: "Sub-Categories",
    rows: [
      {
        name: "1️⃣6️⃣  Has 2 sub-categories",
        assigned: 600,
        activity: -200,
        balance: 400,
        subCategories: [
          { name: "Sub A", category: "cat-sub", sortOrder: 0, hidden: false },
          { name: "Sub B", category: "cat-sub", sortOrder: 1, hidden: false }
        ]
      }
    ]
  }
]

const SectionLabel = ({ label }: { label: string }) => (
  <Table.Tr>
    <Table.Td colSpan={5} py="xs" style={{ background: "var(--mantine-color-dark-6, #f1f3f5)" }}>
      <Text size="xs" fw={700} tt="uppercase" c="dimmed">
        {label}
      </Text>
    </Table.Td>
  </Table.Tr>
)

export const AllStates: Story = {
  render: () => (
    <Box maw={960}>
      <BudgetTableLayout header>
        {sections.map((section) => [
          <SectionLabel key={`label-${section.label}`} label={section.label} />,
          ...section.rows.map((spec) => {
            const r = row(spec)

            return (
              <CategoryRow
                key={spec.name}
                category={r.category}
                month="2026-02"
                catRow={r.catRow}
                onAssign={noop}
                selected={r.selected}
                onRowClick={() => {}}
                onCheckboxChange={() => {}}
              />
            )
          })
        ])}
      </BudgetTableLayout>
    </Box>
  )
}
