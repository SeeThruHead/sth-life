import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { Box, Stack, Text } from "@mantine/core"
import { CategoryInspector } from "./CategoryInspector"
import type { CategoryView, CategoryRowView } from "../../types"

const baseCat: CategoryView = {
  name: "🛒 Groceries",
  group: "🍽️ Food & Dining",
  sortOrder: 0,
  hidden: false,
  subCategories: [],
  target: null
}

const baseCatRow: CategoryRowView = {
  category: "🛒 Groceries",
  budgeted: 500,
  activity: -200,
  balance: 300
}

const targetMonthly = {
  id: "target-1",
  type: "monthly" as const,
  targetAmount: 600,
  dayOfWeek: null,
  dayOfMonth: null,
  targetDate: null,
  nextPeriodBehavior: null,
  customBehavior: null
}

const sharedArgs = {
  month: "2026-02",
  allocations: [] as never[],
  prevCatRows: [] as never[],
  onClose: fn(),
  onSaveTarget: fn(),
  onDeleteTarget: fn(),
  onAssignCategory: fn()
}

const meta: Meta<typeof CategoryInspector> = {
  title: "Budget/CategoryInspector",
  component: CategoryInspector,
  tags: ["autodocs"],
  args: sharedArgs
}

export default meta

type Story = StoryObj<typeof CategoryInspector>

const InspectorContainer = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box>
    <Text fw={700} mb="xs">
      {label}
    </Text>
    <Box bg="#1e2a3a" style={{ width: 350 }}>
      {children}
    </Box>
  </Box>
)

export const AllStates: Story = {
  render: () => (
    <Stack gap="lg">
      <InspectorContainer label="No Selection (Monthly Summary)">
        <CategoryInspector
          {...sharedArgs}
          categories={[]}
          catRows={[]}
          monthlyTotalBudgeted={4500}
          monthlyTotalActivity={-2100}
          monthlyTotalAvailable={2400}
          onAutoAssignUnderfunded={fn()}
          onAutoAssignLastMonth={fn()}
          onAutoAssignSpentLastMonth={fn()}
          onAutoAssignAverage={fn()}
          onResetAvailable={fn()}
          onResetAssigned={fn()}
        />
      </InspectorContainer>

      <InspectorContainer label="Default Single Category">
        <CategoryInspector {...sharedArgs} categories={[baseCat]} catRows={[baseCatRow]} />
      </InspectorContainer>

      <InspectorContainer label="With Target">
        <CategoryInspector
          {...sharedArgs}
          categories={[{ ...baseCat, target: targetMonthly }]}
          catRows={[baseCatRow]}
        />
      </InspectorContainer>

      <InspectorContainer label="Fully Funded Target">
        <CategoryInspector
          {...sharedArgs}
          categories={[{ ...baseCat, target: { ...targetMonthly, id: "target-2", targetAmount: 500 } }]}
          catRows={[baseCatRow]}
        />
      </InspectorContainer>

      <InspectorContainer label="Overspent Category">
        <CategoryInspector
          {...sharedArgs}
          categories={[baseCat]}
          catRows={[{ ...baseCatRow, budgeted: 200, activity: -350, balance: -150 }]}
        />
      </InspectorContainer>

      <InspectorContainer label="Multiple Categories">
        <CategoryInspector
          {...sharedArgs}
          categories={[baseCat, { ...baseCat, name: "🍽️ Restaurants", group: "🍽️ Food & Dining" }]}
          catRows={[baseCatRow, { category: "🍽️ Restaurants", budgeted: 100, activity: -50, balance: 50 }]}
        />
      </InspectorContainer>

      <InspectorContainer label="Without Target">
        <CategoryInspector
          {...sharedArgs}
          categories={[baseCat]}
          catRows={[{ ...baseCatRow, budgeted: 0, activity: 0, balance: 0 }]}
        />
      </InspectorContainer>
    </Stack>
  )
}
