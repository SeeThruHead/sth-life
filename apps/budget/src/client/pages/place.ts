import { placementOf, shiftFor } from "../lib/placement.ts"
import type { Box, Placement } from "../lib/placement.ts"

const pointAt = (box: DOMRect): Box => ({ top: box.top, bottom: box.top, left: box.left, right: box.left })

const anchorOf = (element: HTMLElement, placement: Placement): Box | undefined => {
  if (placement === "cursor") return pointAt(element.getBoundingClientRect())
  const near = placement === "beside" ? element.previousElementSibling : element.parentElement

  return near?.getBoundingClientRect()
}

const placed = (element: HTMLElement): void => {
  const placement = placementOf(element.dataset["place"])

  if (placement === undefined) return
  element.style.setProperty("translate", "0px 0px")
  const anchor = anchorOf(element, placement)

  if (anchor === undefined) return

  const shift = shiftFor(placement, element.getBoundingClientRect(), anchor, {
    width: window.innerWidth,
    height: window.innerHeight
  })

  element.style.setProperty("translate", `${shift.dx}px ${shift.dy}px`)
}

const nothing = (): void => undefined

export const keepOnScreen = (element: Element): (() => void) => {
  if (!(element instanceof HTMLElement)) return nothing
  const again = () => placed(element)
  const resized = new ResizeObserver(again)
  again()
  resized.observe(element)
  window.addEventListener("resize", again)
  void document.fonts.ready.then(again)

  return () => {
    resized.disconnect()
    window.removeEventListener("resize", again)
  }
}
