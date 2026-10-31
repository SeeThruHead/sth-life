import type { PickerGroup } from "../components/transactions/CategoryPicker.ts"

const matches = (text: string, query: string): boolean => text.toLowerCase().includes(query)

const narrowed = (group: PickerGroup, query: string): PickerGroup =>
  matches(group.group, query) ? group : { ...group, items: group.items.filter((item) => matches(item.label, query)) }

const selectedOf = (groups: ReadonlyArray<PickerGroup>, chosen: string): ReadonlyArray<PickerGroup> =>
  groups
    .flatMap((group) => group.items)
    .filter((item) => item.value === chosen)
    .slice(0, 1)
    .map((item) => ({ group: "Selected", items: [item] }))

export const searched = (
  groups: ReadonlyArray<PickerGroup>,
  query: string,
  chosen: string
): ReadonlyArray<PickerGroup> => {
  const wanted = query.trim().toLowerCase()
  const shown = groups.map((group) => narrowed(group, wanted)).filter((group) => group.items.length > 0)

  return wanted === "" ? [...selectedOf(groups, chosen), ...shown] : shown
}
