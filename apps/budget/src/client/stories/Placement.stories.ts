import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, fireEvent, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "./programs.ts"
import {
  closed,
  element,
  iconOverStatus,
  lastCategory,
  narrowNames,
  noSidewaysScroll,
  offRight,
  rightClickAt,
  sideways,
  staysInside,
  viewportFor
} from "./placement.ts"
import type { Pointer, Size } from "./placement.ts"

const meta: Meta = { title: "Placement", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

type Canvas = ReturnType<typeof within>

type Keys = Pointer & {
  readonly click: (target: Element) => Promise<void>
  readonly keyboard: (text: string) => Promise<void>
}

const press = async (canvas: Canvas, userEvent: Keys, name: string | RegExp) => {
  const button = canvas.getByRole("button", { name })
  button.scrollIntoView({ block: "nearest" })
  await userEvent.click(button)
}

const opensInside = async (canvas: Canvas, userEvent: Keys, button: string | RegExp, dialog: string) => {
  await press(canvas, userEvent, button)
  await staysInside(await canvas.findByRole("dialog", { name: dialog }))
  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(canvas.queryByRole("dialog", { name: dialog })).toBeNull())
}

const inspector = (canvasElement: HTMLElement) => canvasElement.querySelector('[aria-label="Inspector"]')

const overlays = (panel: HTMLElement) => getComputedStyle(panel).position === "absolute"

const placedWell = (canvasElement: HTMLElement) => {
  const panel = element(inspector(canvasElement))

  if (overlays(panel)) return within(panel).queryByRole("button", { name: "Close inspector" }) !== null
  const table = element(canvasElement.querySelector('table[aria-label="Budget"]'))

  return table.getBoundingClientRect().right <= panel.getBoundingClientRect().left + 1
}

const lastTransaction = (canvasElement: HTMLElement) => {
  const rows = canvasElement.querySelectorAll('[role="table"] [data-transaction]')

  return element(rows.item(rows.length - 1))
}

const checkDesk = async (canvas: Canvas, canvasElement: HTMLElement, userEvent: Keys) => {
  await canvas.findByRole("table", { name: "Budget" })
  await document.fonts.ready
  await expect(narrowNames(canvasElement, 40)).toEqual([])
  await expect(iconOverStatus(canvasElement)).toEqual([])
  await expect(offRight(canvasElement)).toEqual([])
  await noSidewaysScroll()

  await opensInside(canvas, userEvent, "Assign", "Assign")
  await opensInside(canvas, userEvent, /Ready to Assign$/, "Ready to Assign Breakdown")
  await opensInside(canvas, userEvent, "Category Group", "New category group")

  const last = lastCategory(canvasElement)
  await opensInside(canvas, userEvent, new RegExp(`^Available in ${last}`), `Move money for ${last}`)
  await opensInside(canvas, userEvent, new RegExp(`^Activity in ${last}`), `Activity in ${last}`)

  await press(canvas, userEvent, new RegExp(`^Available in ${last}`))
  await canvas.findByRole("dialog", { name: `Move money for ${last}` })
  await userEvent.keyboard("{Escape}")
  await userEvent.click(canvas.getByRole("checkbox", { name: `Select ${last}` }))
  await waitFor(() => expect(canvas.getByRole("checkbox", { name: `Select ${last}` })).toBeChecked())
  await waitFor(() => expect(element(inspector(canvasElement))).toBeVisible())
  await staysInside(element(inspector(canvasElement)))
  await expect(placedWell(canvasElement)).toBe(true)
  await expect(narrowNames(canvasElement, 40)).toEqual([])
  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(canvas.getByRole("checkbox", { name: `Select ${last}` })).not.toBeChecked())

  await userEvent.click(canvas.getByRole("button", { name: /^Main Checking/ }))
  await canvas.findByRole("heading", { name: "Main Checking" })
  const bottom = lastTransaction(canvasElement)
  bottom.scrollIntoView({ block: "end" })
  await staysInside(await rightClickAt(bottom, userEvent, "left"))
  await userEvent.keyboard("{Escape}")
  await closed(canvasElement, "menu")
  await staysInside(await rightClickAt(lastTransaction(canvasElement), userEvent, "right"))
  await userEvent.keyboard("{Escape}")
  await closed(canvasElement, "menu")
}

const desk = (key: string, size: Size): StoryObj => ({
  ...viewportFor(key, size),
  render: (_args, { globals }: Context) => Programs.appLayout(appearanceOf(globals), `placement-${key}`),
  play: async ({ canvas, canvasElement, userEvent }) => checkDesk(canvas, canvasElement, userEvent)
})

export const Desk1440: StoryObj = {
  ...desk("desk-1440", { width: 1440, height: 900 }),
  name: "1440 by 900: names, popovers, inspector and the right-click menu stay inside"
}

export const Desk1024: StoryObj = {
  ...desk("desk-1024", { width: 1024, height: 600 }),
  name: "1024 by 600: names, popovers, inspector and the right-click menu stay inside"
}

export const Desk960: StoryObj = {
  ...desk("desk-960", { width: 960, height: 700 }),
  name: "960 by 700: names, popovers, inspector and the right-click menu stay inside"
}

const tabBar = (canvasElement: HTMLElement) => element(canvasElement.querySelector("nav:not([aria-label])"))

export const Phone: StoryObj = {
  ...viewportFor("phone-390", { width: 390, height: 844 }),
  name: "390 by 844 phone: tabs, table, popovers and the inspector sheet stay inside",
  render: (_args, { globals }: Context) =>
    Programs.phoneLayout(appearanceOf(globals), "placement", { _tag: "Budget" }, "wide"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = await canvas.findByRole("table", { name: "Budget" })
    await document.fonts.ready
    await expect(sideways(table)).toEqual([])
    await staysInside(tabBar(canvasElement))
    await expect(iconOverStatus(canvasElement)).toEqual([])
    await expect(offRight(canvasElement)).toEqual([])
    await noSidewaysScroll()

    await opensInside(canvas, userEvent, "Assign", "Assign")
    await opensInside(canvas, userEvent, /Ready to Assign$/, "Ready to Assign Breakdown")
    const last = lastCategory(canvasElement)
    await opensInside(canvas, userEvent, new RegExp(`^Available in ${last}`), `Move money for ${last}`)

    await fireEvent.click(element(within(table).getByText(last).closest("tr")))
    await staysInside(await canvas.findByRole("dialog", { name: "Inspector" }))
    await userEvent.click(canvas.getByRole("button", { name: "Close inspector" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Inspector" })).toBeNull())

    await userEvent.click(within(tabBar(canvasElement)).getByRole("button", { name: "Accounts" }))
    await userEvent.click(await canvas.findByRole("button", { name: /^Main Checking/ }))
    await canvas.findByRole("heading", { name: "Main Checking" })
    await expect(sideways(canvas.getByRole("table", { name: "Transactions" }))).toEqual([])
    await noSidewaysScroll()
  }
}
