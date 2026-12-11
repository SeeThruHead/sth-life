import { Schema } from "effect"

export const Point = Schema.Struct({ x: Schema.Finite, y: Schema.Finite })

export type Point = typeof Point.Type

export const swipePixels = 60

export type SwipeStep = -1 | 0 | 1

export const swipeOf = (start: Point, end: Point): SwipeStep => {
  const across = end.x - start.x

  if (Math.abs(across) < swipePixels) return 0

  if (Math.abs(across) < 2 * Math.abs(end.y - start.y)) return 0

  return across > 0 ? -1 : 1
}
