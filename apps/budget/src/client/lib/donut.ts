export type Ring = { readonly size: number; readonly thickness: number }

const at = (value: number) => Math.round(value * 100) / 100

const point = (center: number, radius: number, turn: number) => {
  const angle = turn * 2 * Math.PI - Math.PI / 2

  return `${at(center + radius * Math.cos(angle))} ${at(center + radius * Math.sin(angle))}`
}

const arc = (ring: Ring, from: number, to: number): string => {
  const center = ring.size / 2
  const outer = center
  const inner = center - ring.thickness
  const large = to - from > 0.5 ? 1 : 0

  return [
    `M ${point(center, outer, from)}`,
    `A ${outer} ${outer} 0 ${large} 1 ${point(center, outer, to)}`,
    `L ${point(center, inner, to)}`,
    `A ${inner} ${inner} 0 ${large} 0 ${point(center, inner, from)}`,
    "Z"
  ].join(" ")
}

export const slices = (shares: ReadonlyArray<number>, ring: Ring): ReadonlyArray<string> =>
  shares
    .reduce<{ readonly end: number; readonly ranges: ReadonlyArray<readonly [number, number]> }>(
      (state, share) => ({ end: state.end + share, ranges: [...state.ranges, [state.end, state.end + share]] }),
      { end: 0, ranges: [] }
    )
    .ranges.map(([from, to]) =>
      to - from >= 0.9999 ? `${arc(ring, from, from + 0.5)} ${arc(ring, from + 0.5, from + 1)}` : arc(ring, from, to)
    )
