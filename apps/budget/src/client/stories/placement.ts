import { expect, waitFor, within } from "storybook/test"

export type Pointer = { readonly pointer: (input: object) => Promise<void> }

export type Size = { readonly width: number; readonly height: number }

export const viewportFor = (key: string, size: Size) => ({
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: { [key]: { name: key, styles: { width: `${size.width}px`, height: `${size.height}px` } } }
    }
  },
  globals: { viewport: { value: key, isRotated: false } }
})

export const element = (found: Element | null | undefined): HTMLElement => {
  if (!(found instanceof HTMLElement)) throw new Error("no such element")

  return found
}

const room = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight })

export const outside = (panel: Element): ReadonlyArray<string> => {
  const box = panel.getBoundingClientRect()
  const { width, height } = room()

  const edges: ReadonlyArray<readonly [string, boolean]> = [
    ["left", box.left < 0],
    ["top", box.top < 0],
    ["right", box.right > width],
    ["bottom", box.bottom > height]
  ]

  return edges.filter(([, crossed]) => crossed).map(([edge]) => edge)
}

export const sideways = (panel: Element): ReadonlyArray<string> =>
  outside(panel).filter((edge) => edge === "left" || edge === "right")

export const staysInside = async (panel: Element) => waitFor(() => expect(outside(panel)).toEqual([]))

export const noSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth)

export const categoryNames = (canvasElement: HTMLElement): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tr[data-category] button[aria-label^='Rename ']")].map((button) =>
    (button.getAttribute("aria-label") ?? "").slice("Rename ".length)
  )

export const lastCategory = (canvasElement: HTMLElement): string => categoryNames(canvasElement).at(-1) ?? ""

export const narrowNames = (canvasElement: HTMLElement, least: number): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tr[data-category] button[aria-label^='Rename ']")]
    .filter((name) => name.getBoundingClientRect().width < least)
    .map((name) => name.getAttribute("aria-label") ?? "")

export const iconOverStatus = (canvasElement: HTMLElement): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tr[data-category]")].flatMap((row) => {
    const icon = row.querySelector('[role="img"][title]')
    const status = icon?.parentElement?.nextElementSibling

    if (icon === null || status === null || status === undefined) return []

    return icon.getBoundingClientRect().right > status.getBoundingClientRect().left
      ? [row.getAttribute("data-category") ?? ""]
      : []
  })

export const offRight = (canvasElement: HTMLElement): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tr[data-category] button[aria-label^='Available in ']")]
    .filter((button) => button.getBoundingClientRect().right > room().width)
    .map((button) => button.getAttribute("aria-label") ?? "")

export const closed = async (canvasElement: HTMLElement, role: "dialog" | "menu") =>
  waitFor(() => expect(within(canvasElement.ownerDocument.body).queryByRole(role)).toBeNull())

export const rightClickAt = async (target: HTMLElement, userEvent: Pointer, from: "left" | "right") => {
  const box = target.getBoundingClientRect()
  const right = Math.min(box.right, room().width)
  const clientX = Math.round(from === "left" ? box.left + 24 : right - 24)
  await userEvent.pointer({
    keys: "[MouseRight]",
    target,
    coords: { clientX, clientY: Math.round(box.top + box.height / 2) }
  })

  return within(document.body).findByRole("menu", { name: "Transaction actions" })
}
