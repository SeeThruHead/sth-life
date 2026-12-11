import { Effect } from "effect"

export type Direction = "left" | "right" | "up" | "down"

type Placed = { readonly pane: HTMLElement; readonly rect: DOMRect }

const visible = (element: HTMLElement): boolean => {
  const rect = element.getBoundingClientRect()

  return rect.width > 0 && rect.height > 0
}

const panes = (): ReadonlyArray<Placed> =>
  Array.from(document.querySelectorAll<HTMLElement>("[data-pane]"))
    .filter(visible)
    .map((pane) => ({ pane, rect: pane.getBoundingClientRect() }))

const itemsIn = (pane: HTMLElement): ReadonlyArray<HTMLElement> =>
  Array.from(pane.querySelectorAll<HTMLElement>("[data-pane-item]")).filter(visible)

const activeElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null

const currentPane = (): HTMLElement | null => activeElement()?.closest<HTMLElement>("[data-pane]") ?? null

const overlap = (first: number, firstEnd: number, second: number, secondEnd: number): number =>
  Math.max(0, Math.min(firstEnd, secondEnd) - Math.max(first, second))

const beyond = (from: DOMRect, to: DOMRect, direction: Direction): number | null => {
  if (direction === "left") return to.right <= from.left + 1 ? from.left - to.right : null

  if (direction === "right") return to.left >= from.right - 1 ? to.left - from.right : null

  if (direction === "up") return to.bottom <= from.top + 1 ? from.top - to.bottom : null

  return to.top >= from.bottom - 1 ? to.top - from.bottom : null
}

const alongside = (from: DOMRect, to: DOMRect, direction: Direction): number =>
  direction === "left" || direction === "right"
    ? overlap(from.top, from.bottom, to.top, to.bottom)
    : overlap(from.left, from.right, to.left, to.right)

const neighbour = (from: HTMLElement, direction: Direction): HTMLElement | null => {
  const origin = from.getBoundingClientRect()

  const ranked = panes()
    .filter((placed) => placed.pane !== from)
    .flatMap((placed) => {
      const gap = beyond(origin, placed.rect, direction)

      return gap === null ? [] : [{ pane: placed.pane, gap, shared: alongside(origin, placed.rect, direction) }]
    })
    .toSorted((first, second) => first.gap - second.gap || second.shared - first.shared)

  return ranked[0]?.pane ?? null
}

const lastAttribute = "data-pane-last"

const landing = (pane: HTMLElement): HTMLElement | null => {
  const items = itemsIn(pane)
  const last = items.find((item) => item.hasAttribute(lastAttribute))
  const marked = items.find((item) => item.matches('[aria-current="page"], [aria-selected="true"]'))

  return last ?? marked ?? items[0] ?? null
}

const remembered = (target: HTMLElement): void => {
  const pane = target.closest<HTMLElement>("[data-pane]")

  if (pane === null) return
  pane.querySelectorAll(`[${lastAttribute}]`).forEach((item) => item.removeAttribute(lastAttribute))
  target.setAttribute(lastAttribute, "")
}

const focused = (target: HTMLElement | null): void => {
  if (target === null) return
  remembered(target)
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: "nearest", inline: "nearest" })
}

const mainPane = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-pane="main"]') ?? panes()[0]?.pane ?? null

export const movePane = (direction: Direction) =>
  Effect.sync(() => {
    const from = currentPane() ?? mainPane()
    const to = from === null ? null : (neighbour(from, direction) ?? from)

    focused(to === null ? null : landing(to))
  })

const stepped = (items: ReadonlyArray<HTMLElement>, at: number, step: number): HTMLElement | null => {
  if (at === -1) return step > 0 ? (items[0] ?? null) : (items.at(-1) ?? null)

  return items[Math.min(items.length - 1, Math.max(0, at + step))] ?? null
}

export const moveItem = (step: number) =>
  Effect.sync(() => {
    const pane = currentPane() ?? mainPane()

    if (pane === null) return
    const items = itemsIn(pane)
    const active = activeElement()
    const at = items.findIndex((item) => item === active || (active !== null && item.contains(active)))

    focused(stepped(items, at, step))
  })

const unselectedRow = (element: HTMLElement): boolean =>
  element.getAttribute("role") === "row" && element.getAttribute("aria-selected") === "false"

export const openItem = Effect.sync(() => {
  const active = activeElement()

  if (active === null) return

  if (active === document.body) return
  const selecting = unselectedRow(active)
  active.click()

  if (selecting) active.click()
})
