import { Array } from "effect"
import type { Size } from "./barChart.ts"

export type Lines = {
  readonly paths: ReadonlyArray<string>
  readonly zero: number
  readonly across: ReadonlyArray<number>
}

const rounded = (value: number): number => Math.round(value * 100) / 100

export const lines = (series: ReadonlyArray<ReadonlyArray<number>>, size: Size, steps: boolean): Lines => {
  const values = [0, ...series.flat()]
  const top = Math.max(...values)
  const bottom = Math.min(...values)
  const span = top - bottom === 0 ? 1 : top - bottom
  const y = (value: number) => rounded(((top - value) / span) * size.height)
  const count = Math.max(...series.map((line) => line.length), 1)
  const x = (index: number) => rounded(((index + 0.5) / count) * size.width)
  const flat = (value: number) => `M 0 ${y(value)} H ${size.width}`

  const path = (line: ReadonlyArray<number>) =>
    line.length === 1
      ? flat(Math.max(...line))
      : line
          .map((value, index) => {
            if (index === 0) return `M ${x(index)} ${y(value)}`

            if (steps) return `H ${x(index)} V ${y(value)}`

            return `L ${x(index)} ${y(value)}`
          })
          .join(" ")

  return { paths: series.map(path), zero: y(0), across: Array.makeBy(count, x) }
}
