export type Column = { readonly assets: number; readonly debts: number; readonly net: number }

export type Size = { readonly width: number; readonly height: number }

export type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export type Point = { readonly x: number; readonly y: number }

export type Geometry = {
  readonly assets: ReadonlyArray<Box>
  readonly debts: ReadonlyArray<Box>
  readonly line: ReadonlyArray<Point>
  readonly zero: number
}

const rounded = (value: number): number => Math.round(value * 100) / 100

export const chart = (columns: ReadonlyArray<Column>, size: Size, flipped: boolean): Geometry => {
  const debtsShown = columns.map((column) => (flipped ? 0 - column.debts : column.debts))
  const values = [0, ...columns.flatMap((column) => [column.assets, column.net]), ...debtsShown]
  const top = Math.max(...values)
  const bottom = Math.min(...values)
  const span = top - bottom === 0 ? 1 : top - bottom
  const y = (value: number) => rounded(((top - value) / span) * size.height)
  const slot = columns.length === 0 ? 0 : size.width / columns.length
  const zero = y(0)

  const between = (from: number, to: number) => ({
    y: Math.min(y(from), y(to)),
    height: rounded(Math.abs(y(from) - y(to)))
  })

  const barWidth = rounded(slot * (flipped ? 0.6 : 0.35))
  const assetX = (index: number) => rounded(index * slot + (flipped ? slot * 0.2 : slot * 0.13))
  const debtX = (index: number) => rounded(flipped ? assetX(index) : index * slot + slot * 0.52)

  return {
    assets: columns.map((column, index) => ({ x: assetX(index), width: barWidth, ...between(0, column.assets) })),
    debts: debtsShown.map((debt, index) => ({ x: debtX(index), width: barWidth, ...between(0, debt) })),
    line: columns.map((column, index) => ({ x: rounded(index * slot + slot / 2), y: y(column.net) })),
    zero
  }
}
