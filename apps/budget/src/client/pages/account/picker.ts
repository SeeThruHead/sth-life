import type { CategoryGroup } from "../../../domains/configuration/Category.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import { monthOf, readyToAssign } from "../../../features/transactions/View.ts"
import type { BudgetView } from "../../../features/transactions/View.ts"
import type { Milliunits } from "../../../kernel/Money.ts"
import type { PickerAction, PickerGroup, PickerItem } from "../../components/transactions/CategoryPicker.ts"
import { money } from "../../lib/format.ts"
import { splitKey, transferKey } from "./editor.ts"

export type Source = {
  readonly groups: ReadonlyArray<CategoryGroup>
  readonly month: BudgetView["month"]
}

const itemOf = (value: string, label: string, available: Milliunits): PickerItem => ({
  value,
  label,
  available: money(available),
  overspent: available < 0
})

const allGroups = (source: Source): ReadonlyArray<PickerGroup> => [
  { group: "Inflow", items: [itemOf("ready", "Inflow: Ready to Assign", readyToAssign(source.month))] },
  ...source.groups.map((group) => ({
    group: group.name,
    items: group.categories.map((category) =>
      itemOf(`category:${category.id}`, category.name, monthOf(source.month, category.id).available)
    )
  }))
]

const matches = (text: string, query: string): boolean => text.toLowerCase().includes(query)

const narrowed = (group: PickerGroup, query: string): PickerGroup =>
  matches(group.group, query) ? group : { ...group, items: group.items.filter((item) => matches(item.label, query)) }

export const pickerGroups = (source: Source, query: string): ReadonlyArray<PickerGroup> => {
  const wanted = query.trim().toLowerCase()

  return allGroups(source)
    .map((group) => narrowed(group, wanted))
    .filter((group) => group.items.length > 0)
}

export const shownCategory = (source: Source, key: string): string => {
  if (key === splitKey) return "Split"

  return (
    allGroups(source)
      .flatMap((group) => group.items)
      .find((item) => item.value === key)?.label ?? ""
  )
}

export const pickerActions = (accounts: ReadonlyArray<Account>): ReadonlyArray<PickerAction> => [
  { value: splitKey, label: "Split", icon: "split" },
  ...accounts.map((account): PickerAction => ({
    value: `${transferKey}${account.name}`,
    label: `Transfer: ${account.name}`,
    icon: "transfer"
  }))
]
