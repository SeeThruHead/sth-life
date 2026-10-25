import { placementOf, shiftFor } from "../lib/placement.ts"
import type { Box, Placement } from "../lib/placement.ts"

const pointAt = (box: DOMRect): Box => ({ top: box.top, bottom: box.top, left: box.left, right: box.left })

const anchorOf = (element: HTMLElement, placement: Placement): Box | undefined => {
  if (placement === "cursor") return pointAt(element.getBoundingClientRect())
  const near = placement === "beside" ? element.previousElementSibling : element.parentElement

  return near?.getBoundingClientRect()
}

export const keepOnScreen = (element: Element): void => {
  if (!(element instanceof HTMLElement)) return
  const placement = placementOf(element.dataset["place"])
  if (placement === undefined) return
  const anchor = anchorOf(element, placement)
  if (anchor === undefined) return
  const shift = shiftFor(placement, element.getBoundingClientRect(), anchor, {
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight
  })
  element.style.setProperty("translate", `${shift.dx}px ${shift.dy}px`)
}
