import { Array } from "effect"

const palette = ["#6f9a6b", "#c46a4f", "#d9a441", "#5b86b5", "#9a6fb0", "#4fa3a0", "#b5735b", "#8a8f5a"]

export type Coloured<A> = { readonly item: A; readonly colour: string }

export const coloured = <A>(items: ReadonlyArray<A>): ReadonlyArray<Coloured<A>> =>
  Array.zipWith(
    items,
    Array.flatten(Array.replicate(palette, Math.ceil(items.length / palette.length) + 1)),
    (item, colour) => ({
      item,
      colour
    })
  )

export const combinedColour = "#2f3b33"

export const trendColour = "#8a8f5a"
