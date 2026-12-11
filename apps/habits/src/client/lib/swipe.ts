export const lockPixels = 8

export const commitShare = 0.3

export type Touch =
  | { readonly _tag: "Down"; readonly pointer: number; readonly x: number; readonly y: number; readonly width: number }
  | { readonly _tag: "Move"; readonly pointer: number; readonly x: number; readonly y: number }
  | { readonly _tag: "Up"; readonly pointer: number }

export type Gesture =
  | { readonly _tag: "Idle" }
  | {
      readonly _tag: "Deciding"
      readonly pointer: number
      readonly x: number
      readonly y: number
      readonly width: number
    }
  | { readonly _tag: "Dragging"; readonly pointer: number; readonly x: number; readonly width: number }
  | { readonly _tag: "Spent"; readonly pointer: number }

export type Effect =
  | { readonly _tag: "Follow"; readonly offset: number; readonly reveal: number }
  | { readonly _tag: "Capture"; readonly pointer: number }
  | { readonly _tag: "SpringBack" }
  | { readonly _tag: "Commit" }

export const idle: Gesture = { _tag: "Idle" }

type Step = readonly [Gesture, ReadonlyArray<Effect>]

const still = (gesture: Gesture): Step => [gesture, []]

const isOwn = (gesture: Gesture, pointer: number): boolean => gesture._tag !== "Idle" && gesture.pointer === pointer

const distance = (width: number): number => Math.max(1, width * commitShare)

const decide = (gesture: Extract<Gesture, { _tag: "Deciding" }>, x: number, y: number): Step => {
  const across = x - gesture.x
  const down = y - gesture.y

  if (Math.max(Math.abs(across), Math.abs(down)) < lockPixels) return still(gesture)

  if (Math.abs(down) >= Math.abs(across)) return still(idle)

  if (across > 0) return still(idle)

  return drag({ _tag: "Dragging", pointer: gesture.pointer, x: gesture.x, width: gesture.width }, x, [
    { _tag: "Capture", pointer: gesture.pointer }
  ])
}

const drag = (gesture: Extract<Gesture, { _tag: "Dragging" }>, x: number, before: ReadonlyArray<Effect> = []): Step => {
  const offset = Math.min(0, x - gesture.x)
  const reach = distance(gesture.width)

  if (-offset >= reach) return [{ _tag: "Spent", pointer: gesture.pointer }, [...before, { _tag: "Commit" }]]

  return [gesture, [...before, { _tag: "Follow", offset, reveal: Math.abs(offset) / reach }]]
}

const moved = (gesture: Gesture, x: number, y: number): Step => {
  if (gesture._tag === "Deciding") return decide(gesture, x, y)

  if (gesture._tag === "Dragging") return drag(gesture, x)

  return still(gesture)
}

const lifted = (gesture: Gesture): Step =>
  gesture._tag === "Dragging" ? [idle, [{ _tag: "SpringBack" }]] : still(idle)

export const step = (gesture: Gesture, touch: Touch): Step => {
  if (touch._tag === "Down")
    return still({ _tag: "Deciding", pointer: touch.pointer, x: touch.x, y: touch.y, width: touch.width })

  if (!isOwn(gesture, touch.pointer)) return still(gesture)

  if (touch._tag === "Move") return moved(gesture, touch.x, touch.y)

  return lifted(gesture)
}
