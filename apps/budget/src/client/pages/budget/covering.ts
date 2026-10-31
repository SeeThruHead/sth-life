import { categoriesOf } from "../../../domains/configuration/Category.ts"
import type { Category } from "../../../domains/configuration/Category.ts"
import { coverMoves, endKey, endOf, shortTotal } from "../../../domains/transactions/Assigning.ts"
import type { CoverMove, Shortfall } from "../../../domains/transactions/Assigning.ts"
import { monthOf, readyToAssign } from "../../../domains/transactions/BudgetMonth.ts"
import type { CategoryId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Milliunits } from "../../../kernel/Money.ts"
import type { Data } from "./update.ts"
import type { PickerGroup, PickerItem } from "../../components/transactions/CategoryPicker.ts"
import { money } from "../../lib/format.ts"
import { searched } from "../../lib/picking.ts"

export type Source = { readonly key: string; readonly category: Category | null; readonly has: Milliunits }

const inScope = (scope: CategoryId | null, categoryId: CategoryId): boolean => scope === null || scope === categoryId

export type Short = { readonly category: Category; readonly shortfall: Shortfall }

export const shortIn = (data: Data, scope: CategoryId | null): ReadonlyArray<Short> =>
  categoriesOf(data.groups).flatMap((category) => {
    const available = monthOf(data.month, category.id).available
    if (available >= 0) return []

    return inScope(scope, category.id)
      ? [{ category, shortfall: { categoryId: category.id, short: milliunits(0 - available) } }]
      : []
  })

export const shortfallsIn = (data: Data, scope: CategoryId | null): ReadonlyArray<Shortfall> =>
  shortIn(data, scope).map((short) => short.shortfall)

const readySource = (data: Data): ReadonlyArray<Source> => {
  const has = readyToAssign(data.month)

  return has > 0 ? [{ key: endKey({ _tag: "ReadyToAssign" }), category: null, has }] : []
}

export const sourcesOf = (data: Data): ReadonlyArray<Source> => [
  ...readySource(data),
  ...categoriesOf(data.groups).flatMap((category) => {
    const has = monthOf(data.month, category.id).available

    return has > 0 ? [{ key: endKey({ _tag: "Category", categoryId: category.id }), category, has }] : []
  })
]

export const chosenSource = (data: Data, key: string): Source | undefined => {
  const sources = sourcesOf(data)

  return sources.find((source) => source.key === key) ?? sources[0]
}

export type Cover = { readonly moves: ReadonlyArray<CoverMove>; readonly done: boolean }

export const covered = (data: Data, scope: CategoryId | null, key: string): Cover => {
  const shortfalls = shortfallsIn(data, scope)
  const source = chosenSource(data, key)
  if (source === undefined) return { moves: [], done: false }
  const moves = coverMoves(shortfalls, endOf(source.key), source.has)
  const given = moves.reduce((total, move) => total + move.amount, 0)

  return { moves, done: given >= shortTotal(shortfalls) }
}

const sourceItem = (source: Source, label: string): PickerItem => ({
  value: source.key,
  label,
  available: money(source.has),
  overspent: false
})

const sourceGroups = (data: Data): ReadonlyArray<PickerGroup> => {
  const sources = sourcesOf(data)
  const ready = sources.filter((source) => source.category === null)

  return [
    { group: "Inflow", items: ready.map((source) => sourceItem(source, "Ready to Assign")) },
    ...data.groups.map((group) => ({
      group: group.name,
      items: sources.flatMap((source) =>
        source.category !== null && group.categories.some((category) => category.id === source.category?.id)
          ? [sourceItem(source, source.category.name)]
          : []
      )
    }))
  ]
}

export const coverGroups = (data: Data, query: string, chosen: string): ReadonlyArray<PickerGroup> =>
  searched(sourceGroups(data), query, chosen)
