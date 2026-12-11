const margin = 8
const gap = 6

export type Box = { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number }

export type Shift = { readonly dx: number; readonly dy: number }

export type Placement = "below" | "cursor" | "beside"

export type Room = { readonly width: number; readonly height: number }

const within = (start: number, end: number, limit: number): number => {
  if (end > limit - margin) return Math.max(margin - start, limit - margin - end)

  return start < margin ? margin - start : 0
}

const flipped = (start: number, end: number, before: number, limit: number): number => {
  const size = end - start

  if (end <= limit - margin) return within(start, end, limit)

  if (before - gap - size >= margin) return before - gap - size - start

  return within(start, end, limit)
}

export const shiftFor = (placement: Placement, panel: Box, anchor: Box, room: Room): Shift => {
  if (placement === "beside")
    return {
      dx: flipped(panel.left, panel.right, anchor.left, room.width),
      dy: within(panel.top, panel.bottom, room.height)
    }

  return {
    dx: within(panel.left, panel.right, room.width),
    dy: flipped(panel.top, panel.bottom, anchor.top, room.height)
  }
}

export const placementOf = (value: string | undefined): Placement | undefined =>
  value === "below" || value === "cursor" || value === "beside" ? value : undefined
