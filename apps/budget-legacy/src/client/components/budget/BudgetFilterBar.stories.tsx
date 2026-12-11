import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@mantine/core"
import { BudgetFilterBar, BudgetQuickFilters, BudgetCategoryFilterBar } from "./BudgetFilterBar"
import { fn } from "storybook/test"

// --- BudgetQuickFilters stories ---

const quickFiltersMeta: Meta<typeof BudgetQuickFilters> = {
  title: "Budget/BudgetQuickFilters",
  component: BudgetQuickFilters,
  tags: ["autodocs"]
}

export default quickFiltersMeta

type QuickFiltersStory = StoryObj<typeof BudgetQuickFilters>

export const AllStates: QuickFiltersStory = {
  name: "All States",
  render: () => (
    <Stack gap="lg">
      <div>
        <Text fw={700} mb={4}>
          No Overspent, All selected
        </Text>
        <BudgetQuickFilters filter="all" onFilterChange={fn()} overspentCount={0} />
      </div>
      <div>
        <Text fw={700} mb={4}>
          No Overspent, Underfunded selected
        </Text>
        <BudgetQuickFilters filter="underfunded" onFilterChange={fn()} overspentCount={0} />
      </div>
      <div>
        <Text fw={700} mb={4}>
          No Overspent, Money Available selected
        </Text>
        <BudgetQuickFilters filter="money-available" onFilterChange={fn()} overspentCount={0} />
      </div>
      <div>
        <Text fw={700} mb={4}>
          3 Overspent, All selected
        </Text>
        <BudgetQuickFilters filter="all" onFilterChange={fn()} overspentCount={3} />
      </div>
      <div>
        <Text fw={700} mb={4}>
          3 Overspent, Overspent selected
        </Text>
        <BudgetQuickFilters filter="overspent" onFilterChange={fn()} overspentCount={3} />
      </div>
      <div>
        <Text fw={700} mb={4}>
          1 Overspent, Underfunded selected
        </Text>
        <BudgetQuickFilters filter="underfunded" onFilterChange={fn()} overspentCount={1} />
      </div>
    </Stack>
  )
}

// --- BudgetCategoryFilterBar stories (as named exports) ---

export const CategoryFilterBarDefault = {
  render: () => {
    const [search, setSearch] = useState("")

    return <BudgetCategoryFilterBar searchQuery={search} onSearchChange={setSearch} onAddGroup={fn()} />
  }
}

export const CategoryFilterBarWithUndoRedo = {
  render: () => {
    const [search, setSearch] = useState("")

    return (
      <BudgetCategoryFilterBar
        searchQuery={search}
        onSearchChange={setSearch}
        onAddGroup={fn()}
        canUndo={true}
        canRedo={false}
        onUndo={fn()}
        onRedo={fn()}
      />
    )
  }
}

export const CategoryFilterBarWithSearch = {
  render: () => {
    const [search, setSearch] = useState("groceries")

    return <BudgetCategoryFilterBar searchQuery={search} onSearchChange={setSearch} onAddGroup={fn()} />
  }
}

// --- Combined BudgetFilterBar (backward compat) ---

export const CombinedDefault = {
  render: () => {
    const [filter, setFilter] = useState("all")
    const [search, setSearch] = useState("")

    return (
      <BudgetFilterBar
        filter={filter}
        onFilterChange={setFilter}
        searchQuery={search}
        onSearchChange={setSearch}
        onAddGroup={fn()}
      />
    )
  }
}

export const CombinedWithUndoRedo = {
  render: () => {
    const [filter, setFilter] = useState("all")
    const [search, setSearch] = useState("")

    return (
      <BudgetFilterBar
        filter={filter}
        onFilterChange={setFilter}
        searchQuery={search}
        onSearchChange={setSearch}
        onAddGroup={fn()}
        canUndo={true}
        canRedo={false}
        onUndo={fn()}
        onRedo={fn()}
      />
    )
  }
}
