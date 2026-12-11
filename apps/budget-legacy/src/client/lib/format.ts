/** Format a dollar amount */
export const formatDollars = (dollars: number): string => {
  const abs = Math.abs(dollars)
  const s = abs.toLocaleString("en-US", { style: "currency", currency: "USD" })

  return dollars < 0 ? `-${s}` : s
}

/** Format a dollar amount, always positive (for outflow/inflow columns) */
export const formatDollarsAbs = (dollars: number): string =>
  Math.abs(dollars).toLocaleString("en-US", { style: "currency", currency: "USD" })

/** Format month string "YYYY-MM" to display like "February 2026" */
export const formatMonth = (m: string): string => {
  const [year, month] = m.split("-")
  const date = new Date(Number(year), Number(month) - 1, 1)

  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
}
