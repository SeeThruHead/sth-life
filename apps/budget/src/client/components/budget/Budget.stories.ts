import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { gallery } from "@sth-life/framework/client/stories/gallery.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import * as Programs from "../../stories/programs.ts"
import * as SampleBudget from "../../sample/budget.ts"
import { Icon, iconNames } from "../icons/Icon.ts"
import { AvailableBadge } from "./AvailableBadge.ts"
import { ProgressBar } from "./ProgressBar.ts"

const meta: Meta = { title: "Budget", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const Badges: StoryObj = {
  name: "Available badge",
  render: (_args, { globals }: Context) =>
    gallery(appearanceOf(globals), "badges", (h) =>
      Stack(h, {
        direction: "row",
        children: [
          AvailableBadge(h, { state: "funded", amount: "$250.00" }),
          AvailableBadge(h, { state: "overspent", amount: "-$45.00" }),
          AvailableBadge(h, { state: "zero", amount: "$0.00" }),
          AvailableBadge(h, { state: "underfunded", amount: "$100.00" })
        ]
      })
    ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("-$45.00")).toBeVisible()
    await expect(canvas.getByText("$0.00")).toBeVisible()
  }
}

export const Progress: StoryObj = {
  name: "Progress bar",
  render: (_args, { globals }: Context) =>
    gallery(appearanceOf(globals), "progress", (h) =>
      Stack(h, {
        gap: 18,
        children: [
          ProgressBar(h, { left: 0, spent: 0, over: 0 }),
          ProgressBar(h, { left: 1, spent: 0, over: 0 }),
          ProgressBar(h, { left: 0.6, spent: 0.4, over: 0 }),
          ProgressBar(h, { left: 0, spent: 1, over: 0 }),
          ProgressBar(h, { left: 0, spent: 0.625, over: 0.375 }),
          ProgressBar(h, { left: 0.4, spent: 0, over: 0 })
        ]
      })
    ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-part="over"]')).toHaveLength(1))
    await expect(canvasElement.querySelectorAll('[data-part="spent"]')).toHaveLength(3)
  }
}

export const Table: StoryObj = {
  name: "Budget table",
  render: (_args, { globals }: Context) => Programs.budgetTable(appearanceOf(globals), "full"),
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("table", { name: "Budget" })
    await expect(table).toHaveTextContent("Overspent $95.00 of $80.00")
    await expect(table).toHaveTextContent("Spent $320.00 of $500.00")
    await expect(table).toHaveTextContent("Fully Spent")
    await expect(table).toHaveTextContent("$40.00 more needed by Dec 1")
    await expect(canvas.getByRole("button", { name: "Available in ⚡ Electricity: -$15.00" })).toBeVisible()
    await expect(canvas.getByRole("img", { name: "Target: $1,800.00" })).toBeVisible()
  }
}

export const Assigning: StoryObj = {
  name: "Budget table, assigning money",
  render: (_args, { globals }: Context) => Programs.budgetTable(appearanceOf(globals), "assigning"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Assigned to 🛒 Groceries: $500.00" }))
    const input = await canvas.findByRole("textbox", { name: "Assigned to 🛒 Groceries" })
    await waitFor(() => expect(input).toHaveFocus())
    await userEvent.type(input, "+100{Enter}")
    await expect(await canvas.findByRole("button", { name: "Assigned to 🛒 Groceries: $600.00" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Available in 🛒 Groceries: $280.00" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Assigned to ☕ Coffee: $40.00" }))
    await userEvent.type(await canvas.findByRole("textbox", { name: "Assigned to ☕ Coffee" }), "75{Escape}")
    await expect(await canvas.findByRole("button", { name: "Assigned to ☕ Coffee: $40.00" })).toBeVisible()
  }
}

export const Selecting: StoryObj = {
  name: "Budget table, selecting and collapsing",
  render: (_args, { globals }: Context) => Programs.budgetTable(appearanceOf(globals), "selecting"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const rows = () => canvasElement.querySelectorAll('tr[aria-selected="true"]')
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select 🍽️ Flexible Spending" }))
    await waitFor(() => expect(rows()).toHaveLength(4))
    await expect(canvas.getByRole("checkbox", { name: "Select all categories" })).toHaveAttribute(
      "aria-checked",
      "mixed"
    )

    await userEvent.click(canvas.getByText("🏠 Rent").closest("tr") ?? canvasElement)
    await waitFor(() => expect(rows()).toHaveLength(1))
    await userEvent.keyboard("{Shift>}")
    await userEvent.click(canvas.getByText("🛡️ Insurance").closest("tr") ?? canvasElement)
    await userEvent.keyboard("{/Shift}")
    await waitFor(() => expect(rows()).toHaveLength(4))

    await userEvent.click(canvas.getByRole("checkbox", { name: "Select all categories" }))
    await waitFor(() => expect(rows()).toHaveLength(13))
    await userEvent.click(canvas.getByRole("checkbox", { name: "Select all categories" }))
    await waitFor(() => expect(rows()).toHaveLength(0))

    await userEvent.click(canvas.getByRole("button", { name: "Collapse 📅 Annual Bills" }))
    await waitFor(() => expect(canvas.queryByText("🚗 Car Registration")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Collapse all groups" }))
    await waitFor(() => expect(canvas.queryByText("🏠 Rent")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Expand all groups" }))
    await expect(await canvas.findByText("🚗 Car Registration")).toBeVisible()
  }
}

export const Popovers: StoryObj = {
  name: "Budget table, renaming, adding, activity and moving money",
  render: (_args, { globals }: Context) => Programs.budgetTable(appearanceOf(globals), "popovers"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Rename ☕ Coffee" }))
    const name = await canvas.findByRole("textbox", { name: "Category name" })
    await userEvent.clear(name)
    await userEvent.keyboard("{Enter}")
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter a name")
    await userEvent.type(name, "☕ Cafés{Enter}")
    await expect(await canvas.findByRole("button", { name: "Rename ☕ Cafés" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Add category to 🎁 Saving For" }))
    await userEvent.type(await canvas.findByRole("textbox", { name: "New category name" }), "🚲 Bike{Enter}")
    await expect(await canvas.findByRole("button", { name: "Rename 🚲 Bike" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Activity in 🛒 Groceries: -$320.00" }))
    const activity = await canvas.findByRole("dialog", { name: "Activity in 🛒 Groceries" })
    await expect(activity).toHaveTextContent("Activity Details")
    await expect(within(activity).getByText("Costco")).toBeVisible()
    await userEvent.click(within(activity).getByText("Costco"))
    await expect(canvas.getByRole("dialog", { name: "Activity in 🛒 Groceries" })).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "Activity in 🛒 Groceries: -$320.00" }))
    await userEvent.click(canvas.getByRole("button", { name: "Activity in 🛒 Groceries: -$320.00" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "Activity in 🚗 Car Registration: $0.00" }))
    await expect(await canvas.findByRole("dialog", { name: "Activity in 🚗 Car Registration" })).toHaveTextContent(
      "$0.00 in transactions this month"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Activity in 🍽️ Dining Out: -$175.00" }))
    await expect(await canvas.findByRole("dialog", { name: "Activity in 🍽️ Dining Out" })).toHaveTextContent(
      "Uber Eats refund$10.00"
    )

    await userEvent.click(canvas.getByRole("button", { name: "Available in 🍽️ Dining Out: -$25.00" }))
    await expect(await canvas.findByRole("dialog", { name: "Move money for 🍽️ Dining Out" })).toHaveTextContent(
      "Cover $25.00 from another category"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Available in 🛒 Groceries: $180.00" }))
    await expect(await canvas.findByRole("dialog", { name: "Move money for 🛒 Groceries" })).toHaveTextContent(
      "Move $180.00 to another category"
    )
  }
}

export const Empty: StoryObj = {
  name: "Budget table, empty",
  render: (_args, { globals }: Context) =>
    Programs.budgetTable(appearanceOf(globals), "empty", [], SampleBudget.emptyMonth),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No categories yet. Add a category group to start.")).toBeVisible()
  }
}

export const Icons: StoryObj = {
  name: "Icons",
  render: (_args, { globals }: Context) =>
    gallery(appearanceOf(globals), "icons", (h) =>
      Stack(h, {
        direction: "row",
        children: [
          ...iconNames.map((name) =>
            h.span([h.Title(name), h.DataAttribute("icon", name)], [Icon(h, { name, size: 20, stroke: 2 })])
          ),
          Icon(h, { name: "check" })
        ]
      })
    ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll("[data-icon] svg")).toHaveLength(iconNames.length))
  }
}
