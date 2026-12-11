import { categoriesOf } from "../../../domains/configuration/Category.ts"
import type { Category } from "../../../domains/configuration/Category.ts"
import { coverMoves, endKey, endOf, shortTotal } from "../../../domains/transactions/Assigning.ts"
import type { CoverMove, Held, Shortfall } from "../../../domains/transactions/Assigning.ts"
import { monthOf, readyToAssign } from "../../../domains/transactions/BudgetMonth.ts"
import type { CategoryId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import type { Milliunits } from "../../../kernel/Money.ts"
import type { Month } from "../../../kernel/Month.ts"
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

const thisMonth = (data: Data): ReadonlyArray<Source> => [
  ...readySource(data),
  ...categoriesOf(data.groups).flatMap((category) => {
    const has = monthOf(data.month, category.id).available

    return has > 0 ? [{ key: endKey({ _tag: "Category", categoryId: category.id }), category, has }] : []
  })
]

const heldSource = (data: Data, held: Held): ReadonlyArray<Source> =>
  categoriesOf(data.groups).flatMap((category) =>
    category.id === held.categoryId
      ? [{ key: endKey({ _tag: "Category", categoryId: category.id }), category, has: held.has }]
      : []
  )

export const coverMonths = (data: Data): ReadonlyArray<Month> => [
  data.month.month,
  ...new Set(data.ahead.filter((held) => held.month > data.month.month).map((held) => held.month))
]

export const steppedFrom = (months: ReadonlyArray<Month>, from: Month, step: -1 | 1): Month | undefined =>
  step === 1 ? months.find((month) => month > from) : months.findLast((month) => month < from)

export const sourcesOf = (data: Data, at: Month | null): ReadonlyArray<Source> =>
  at === null
    ? thisMonth(data)
    : data.ahead.filter((held) => held.month === at).flatMap((held) => heldSource(data, held))

export const chosenSource = (data: Data, at: Month | null, key: string): Source | undefined => {
  const sources = sourcesOf(data, at)

  return sources.find((source) => source.key === key) ?? sources[0]
}

export type Cover = { readonly moves: ReadonlyArray<CoverMove>; readonly done: boolean }

export const covered = (data: Data, scope: CategoryId | null, at: Month | null, key: string): Cover => {
  const shortfalls = shortfallsIn(data, scope)
  const source = chosenSource(data, at, key)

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

const sourceGroups = (data: Data, at: Month | null): ReadonlyArray<PickerGroup> => {
  const sources = sourcesOf(data, at)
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

export const coverGroups = (data: Data, at: Month | null, query: string, chosen: string): ReadonlyArray<PickerGroup> =>
  searched(sourceGroups(data, at), query, chosen)
