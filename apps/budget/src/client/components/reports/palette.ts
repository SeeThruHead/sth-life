import { Array } from "effect"

const palette = ["#6f9a6b", "#c46a4f", "#d9a441", "#5b86b5", "#9a6fb0", "#4fa3a0", "#b5735b", "#8a8f5a"]

const cool = ["#6f9a6b", "#5b86b5", "#4fa3a0", "#9a6fb0"]

const warm = ["#c46a4f", "#d9a441", "#b5735b"]

export type Coloured<A> = { readonly item: A; readonly colour: string }

const paired = <A>(items: ReadonlyArray<A>, colours: ReadonlyArray<string>): ReadonlyArray<Coloured<A>> =>
  Array.zipWith(
    items,
    Array.flatten(Array.replicate(colours, Math.ceil(items.length / colours.length) + 1)),
    (item, colour) => ({ item, colour })
  )

export const coloured = <A>(items: ReadonlyArray<A>): ReadonlyArray<Coloured<A>> => paired(items, palette)

export const colouredApart = <A>(items: ReadonlyArray<A>, isDebt: (item: A) => boolean): ReadonlyArray<Coloured<A>> => {
  const placed = items.map((item, at) => ({ item, at, debt: isDebt(item) }))

  return [
    ...paired(
      placed.filter((entry) => !entry.debt),
      cool
    ),
    ...paired(
      placed.filter((entry) => entry.debt),
      warm
    )
  ]
    .toSorted((left, right) => left.item.at - right.item.at)
    .map((entry) => ({ item: entry.item.item, colour: entry.colour }))
}

export const combinedColour = "#2f3b33"

export const trendColour = "#8a8f5a"
