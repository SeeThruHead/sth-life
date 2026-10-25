import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../../stories/programs.ts"

const meta: Meta = { title: "Reports", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

const lineOf = (canvasElement: HTMLElement, key: string) => {
  const found = canvasElement.querySelector(`[data-line="${key}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`no line ${key}`)

  return within(found)
}

export const IncomeExpense: StoryObj = {
  name: "Income vs expense",
  render: (_args, { globals }: Context) => Programs.incomeExpenseReport(appearanceOf(globals), "full", "wide"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = within(await canvas.findByRole("table", { name: "Income vs expense" }))
    await expect(table.getByRole("columnheader", { name: "Mar 2025" })).toBeVisible()
    await expect(table.getByRole("columnheader", { name: "Feb 2026" })).toBeVisible()
    await expect(table.getByRole("columnheader", { name: "Average" })).toBeVisible()
    await expect(lineOf(canvasElement, "acme").getByText("$84,000.00")).toBeInTheDocument()
    await expect(lineOf(canvasElement, "refund").getAllByText("$1,240.00")).toHaveLength(2)

    await expect(table.getByText("🛒 Groceries")).toBeVisible()
    await userEvent.click(table.getByRole("button", { name: "🍽️ Flexible Spending" }))
    await waitFor(() => expect(table.queryByText("🛒 Groceries")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Collapse all" }))
    await waitFor(() => expect(table.queryByText("🏠 Rent")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Expand all" }))
    await expect(await table.findByText("🛒 Groceries")).toBeVisible()
    await expect(table.getByText("🏠 Rent")).toBeVisible()

    const july = [...canvasElement.querySelectorAll('[data-line="Net Income"] td')][4]
    await expect(july?.textContent).toMatch(/^-\$/)
    await expect(lineOf(canvasElement, "savings").getAllByText(/%$/).length).toBe(12)
  }
}

export const IncomeExpensePhone: StoryObj = {
  name: "Income vs expense on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) => Programs.incomeExpenseReport(appearanceOf(globals), "phone", "phone"),
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("table", { name: "Income vs expense" })
    const frame = canvasElement.querySelector("table")?.parentElement
    if (!(frame instanceof HTMLElement)) throw new Error("no frame")
    await expect(frame.scrollWidth).toBeGreaterThan(frame.clientWidth)
    await expect(getComputedStyle(frame).overflowX).toBe("auto")
  }
}
