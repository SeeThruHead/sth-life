import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, fireEvent, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { gallery } from "@sth-life/framework/client/stories/gallery.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import * as Programs from "../../stories/programs.ts"
import * as SampleBudget from "../../sample/budget.ts"
import { dollars } from "../../../kernel/Money.ts"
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

export const Hiding: StoryObj = {
  name: "Budget screen, hiding a category and showing it again",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "hiding"),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("region", { name: "Hidden categories" })).toBeNull()
    await userEvent.click(await canvas.findByRole("button", { name: "Rename ☕ Coffee" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Hide ☕ Coffee" }))
    await waitFor(() => expect(canvas.queryByRole("button", { name: "Rename ☕ Coffee" })).toBeNull())
    const toggle = await canvas.findByRole("button", { name: "Hidden categories (1)" })
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(toggle)
    const show = await canvas.findByRole("button", { name: "Show ☕ Coffee" })
    const hidden = canvas.getByRole("region", { name: "Hidden categories" })
    await expect(within(hidden).getByText("☕ Coffee")).toBeVisible()
    await userEvent.click(show)
    await expect(await canvas.findByRole("button", { name: "Rename ☕ Coffee" })).toBeVisible()
    await waitFor(() => expect(canvas.queryByRole("region", { name: "Hidden categories" })).toBeNull())
  }
}

export const HiddenOpen: StoryObj = {
  name: "Budget screen, hidden categories open",
  render: (_args, { globals }: Context) => Programs.hiddenOpen(appearanceOf(globals)),
  play: async ({ canvas }) => {
    const hidden = await canvas.findByRole("region", { name: "Hidden categories" })
    await expect(within(hidden).getByRole("button", { name: "Show ☕ Coffee" })).toBeVisible()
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
    await expect(await canvas.findByText("No categories yet. Add a category group to get started.")).toBeVisible()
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

export const Header: StoryObj = {
  name: "Month header and Ready to Assign",
  render: (_args, { globals }: Context) => Programs.budgetHeader(appearanceOf(globals), "ready"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "February 2026" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "$1,823.00 Ready to Assign" }))
    const breakdown = await canvas.findByRole("dialog", { name: "Ready to Assign Breakdown" })
    await expect(breakdown).toHaveTextContent("Ready to Assign left over from last month+$1,250.00")
    await expect(breakdown).toHaveTextContent("Inflow: Ready to Assign transactions in February 2026+$4,000.00")
    await expect(breakdown).toHaveTextContent("Assigned in February 2026-$3,427.00")
    await expect(breakdown).toHaveTextContent("Total Ready to Assign= +$1,823.00")
    await userEvent.click(canvas.getByRole("button", { name: "$1,823.00 Ready to Assign" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "Next month" }))
    await expect(await canvas.findByRole("heading", { name: "March 2026" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Previous month" }))
    await expect(await canvas.findByRole("heading", { name: "February 2026" })).toBeVisible()
  }
}

export const AssignMenu: StoryObj = {
  name: "Assign menu",
  render: (_args, { globals }: Context) => Programs.budgetHeader(appearanceOf(globals), "assign"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Assign" }))
    const menu = await canvas.findByRole("dialog", { name: "Assign" })
    await expect(within(menu).getByRole("button", { name: "Assigned Last Month $3,407.00" })).toBeEnabled()
    await expect(within(menu).getByRole("button", { name: "Spent Last Month $2,919.20" })).toBeEnabled()
    await userEvent.click(within(menu).getByRole("button", { name: "Manually" }))
    await expect(await within(menu).findByText("Coming soon")).toBeVisible()
    await userEvent.click(within(menu).getByRole("button", { name: "⚡ Auto" }))
    await userEvent.click(await within(menu).findByRole("button", { name: "Underfunded $5,227.00" }))
    await expect(await canvas.findByRole("button", { name: "-$3,404.00 Ready to Assign" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Assign" }))
    await expect(await canvas.findByRole("button", { name: "Underfunded $0.00" })).toBeDisabled()
    await userEvent.click(canvas.getByRole("button", { name: "Reset Assigned Amounts $0.00" }))
    await expect(await canvas.findByRole("button", { name: "$5,250.00 Ready to Assign" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Assign" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Reset Available Amounts $0.00" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Assign" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Assigned Last Month $3,407.00" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Assign" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Spent Last Month $2,919.20" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
  }
}

export const NegativeReady: StoryObj = {
  name: "Month header, more assigned than there is",
  render: (_args, { globals }: Context) =>
    Programs.budgetHeader(appearanceOf(globals), "negative", { ...SampleBudget.february, inflows: dollars(1800) }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "-$377.00 Ready to Assign" }))
    await expect(await canvas.findByRole("dialog", { name: "Ready to Assign Breakdown" })).toHaveTextContent(
      "Total Ready to Assign= -$377.00"
    )
  }
}

export const Screen: StoryObj = {
  name: "Budget screen",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "full"),
  play: async ({ canvas, userEvent }) => {
    const table = await canvas.findByRole("table", { name: "Budget" })
    const quick = within(canvas.getByRole("group", { name: "Show categories" }))
    await userEvent.click(quick.getByRole("button", { name: "3 Overspent" }))
    await waitFor(() => expect(within(table).queryByText("🏠 Rent")).toBeNull())
    await expect(within(table).getByText("⚡ Electricity")).toBeVisible()
    await expect(within(table).queryByText("💻 New Laptop")).toBeNull()
    await userEvent.click(quick.getByRole("button", { name: "Underfunded" }))
    await expect(await within(table).findByText("💻 New Laptop")).toBeVisible()
    await userEvent.click(quick.getByRole("button", { name: "Money Available" }))
    await expect(await within(table).findByText("☕ Coffee")).toBeVisible()
    await userEvent.click(quick.getByRole("button", { name: "All" }))

    await userEvent.type(canvas.getByRole("searchbox", { name: "Filter categories" }), "gro")
    await waitFor(() => expect(within(table).queryByText("🏠 Rent")).toBeNull())
    await expect(within(table).getByText("🛒 Groceries")).toBeVisible()
    await userEvent.clear(canvas.getByRole("searchbox", { name: "Filter categories" }))
    await userEvent.type(canvas.getByRole("searchbox", { name: "Filter categories" }), "zzz")
    await userEvent.click(quick.getByRole("button", { name: "3 Overspent" }))
    await expect(await canvas.findByText("No categories match the current filter.")).toBeVisible()
    await userEvent.clear(canvas.getByRole("searchbox", { name: "Filter categories" }))
    await userEvent.click(quick.getByRole("button", { name: "All" }))

    await userEvent.click(canvas.getByRole("button", { name: "Category Group" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Save" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter a name")
    await userEvent.type(canvas.getByRole("textbox", { name: "New category group name" }), "🐶 Pets")
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await expect(await within(table).findByText("🐶 Pets")).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
    await waitFor(() => expect(within(table).queryByText("🐶 Pets")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }))
    await expect(await within(table).findByText("🐶 Pets")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Redo" })).toBeDisabled()
  }
}

export const EmptyScreen: StoryObj = {
  name: "Budget screen, nothing yet",
  render: (_args, { globals }: Context) =>
    Programs.budgetScreen(appearanceOf(globals), "empty", [], SampleBudget.emptyMonth, undefined, false),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No categories yet. Add a category group to get started.")).toBeVisible()
    await expect(canvas.queryByRole("button", { name: /Overspent/ })).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Undo" })).toBeNull()
  }
}

const inspectorOf = async (canvasElement: HTMLElement) =>
  within(await within(canvasElement).findByRole("complementary", { name: "Inspector" }))

export const SummaryInspector: StoryObj = {
  name: "Inspector, monthly summary",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "summary"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const inspector = await inspectorOf(canvasElement)
    await expect(inspector.getByRole("heading", { name: "Monthly Summary" })).toBeVisible()
    await expect(inspector.getByText("$3,427.00")).toBeVisible()
    await expect(inspector.getByRole("button", { name: "Average Assigned" })).toBeDisabled()
    await userEvent.click(inspector.getByRole("button", { name: "Auto-Assign" }))
    await waitFor(() => expect(inspector.queryByRole("button", { name: "Underfunded" })).toBeNull())
    await userEvent.click(inspector.getByRole("button", { name: "Auto-Assign" }))
    await userEvent.click(await inspector.findByRole("button", { name: "Assigned Last Month" }))
    await expect(await canvas.findByRole("button", { name: "$1,843.00 Ready to Assign" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Spent Last Month" }))
    await userEvent.click(inspector.getByRole("button", { name: "Underfunded" }))
    await userEvent.click(inspector.getByRole("button", { name: "Reset Available Amounts" }))
    await userEvent.click(inspector.getByRole("button", { name: "Reset Assigned Amounts" }))
    await expect(await canvas.findByRole("button", { name: "$5,250.00 Ready to Assign" })).toBeVisible()
  }
}

export const CategoryInspector: StoryObj = {
  name: "Inspector, one category and its target",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "category"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select 🎄 Gifts" }))
    const inspector = await inspectorOf(canvasElement)
    await expect(await inspector.findByRole("heading", { name: "🎄 Gifts" })).toBeVisible()
    await expect(inspector.getByText("📅 Annual Bills")).toBeVisible()
    await expect(inspector.getByText("Yearly Target")).toBeVisible()
    await expect(inspector.getByRole("img", { name: "0% funded" })).toBeVisible()
    await expect(inspector.getByText("Still Needed")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Underfunded $400.00" }))
    await expect(await inspector.findByRole("img", { name: "100% funded" })).toBeVisible()
    await expect(inspector.queryByText("Still Needed")).toBeNull()

    await userEvent.click(inspector.getByRole("button", { name: "Edit" }))
    const amount = await inspector.findByRole("textbox", { name: "Target amount" })
    await expect(amount).toHaveValue("400.00")
    await expect(inspector.getByLabelText("Target date")).toHaveValue("2026-12-01")
    await userEvent.selectOptions(
      inspector.getByRole("combobox", { name: "Next year I want to" }),
      "Refill up to $400.00"
    )
    await userEvent.clear(amount)
    await userEvent.type(amount, "abc")
    await userEvent.tab()
    await expect(await inspector.findByRole("alert")).toHaveTextContent("Enter an amount like 1,140 or 152.50")
    await userEvent.clear(amount)
    await userEvent.type(amount, "450")
    await userEvent.click(inspector.getByRole("button", { name: "Save Target" }))
    await expect(await inspector.findByText("$400.00 of $450.00")).toBeVisible()
    await expect(inspector.getByRole("img", { name: "89% funded" })).toBeVisible()

    await userEvent.click(inspector.getByRole("button", { name: "Edit" }))
    await userEvent.click(await inspector.findByRole("button", { name: "Delete" }))
    await expect(await inspector.findByText("No target set.")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Create Target" }))
    await userEvent.click(await inspector.findByRole("button", { name: "Cancel" }))
    await expect(await inspector.findByRole("button", { name: "Create Target" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Target" }))
    await waitFor(() => expect(inspector.queryByText("No target set.")).toBeNull())

    await userEvent.click(inspector.getByRole("button", { name: "Notes" }))
    await userEvent.type(await inspector.findByRole("textbox", { name: "Note" }), "Mom, Dad, Leo")
    await waitFor(() => expect(inspector.getByRole("textbox", { name: "Note" })).toHaveValue("Mom, Dad, Leo"))
    await userEvent.click(inspector.getByRole("heading", { name: "🎄 Gifts" }))
    await userEvent.click(canvas.getByRole("checkbox", { name: "Select 🎄 Gifts" }))
    await expect(await inspector.findByRole("heading", { name: "Monthly Summary" })).toBeVisible()
    await userEvent.click(canvas.getByRole("checkbox", { name: "Select 🎄 Gifts" }))
    await expect(await inspector.findByRole("heading", { name: "🎄 Gifts" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Notes" }))
    await expect(await inspector.findByRole("textbox", { name: "Note" })).toHaveValue("Mom, Dad, Leo")

    await userEvent.click(inspector.getByRole("button", { name: "Close inspector" }))
    await expect(await inspector.findByRole("heading", { name: "Monthly Summary" })).toBeVisible()
  }
}

export const SnoozedTarget: StoryObj = {
  name: "Inspector, a target snoozed for the month",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "category"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select 🎄 Gifts" }))
    const inspector = await inspectorOf(canvasElement)
    await expect(await inspector.findByText(/^Not needed in /)).toBeVisible()
    await expect(inspector.getByText("Still Needed")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Snooze" }))
    await expect(await inspector.findByText(/^Snoozed for .*: it asks for nothing this month\.$/)).toBeVisible()
    await expect(inspector.queryByText("Still Needed")).toBeNull()
    await userEvent.click(inspector.getByRole("button", { name: "Wake" }))
    await expect(await inspector.findByText("Still Needed")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Snooze" }))
    await expect(await inspector.findByRole("button", { name: "Wake" })).toBeVisible()
  }
}

export const NewTargets: StoryObj = {
  name: "Inspector, creating each kind of target",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "targets"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select ☕ Coffee" }))
    const inspector = await inspectorOf(canvasElement)
    await userEvent.click(await inspector.findByRole("button", { name: "Create Target" }))
    await expect(await inspector.findByRole("combobox", { name: "Day of month" })).toHaveValue("0")
    await userEvent.selectOptions(inspector.getByRole("combobox", { name: "Day of month" }), "22nd")
    await userEvent.click(inspector.getByRole("button", { name: "Weekly" }))
    await userEvent.selectOptions(await inspector.findByRole("combobox", { name: "Day of week" }), "Friday")
    const amount = inspector.getByRole("textbox", { name: "Target amount" })
    await userEvent.clear(amount)
    await userEvent.type(amount, "12")
    await waitFor(() =>
      expect(inspector.getByRole("combobox", { name: "Next month I want to" })).toHaveTextContent(
        "Set aside another $12.00/week"
      )
    )
    await userEvent.click(inspector.getByRole("button", { name: "Custom" }))
    await userEvent.selectOptions(
      await inspector.findByRole("combobox", { name: "Custom behavior" }),
      "Have a balance of $12.00"
    )
    await userEvent.click(inspector.getByRole("button", { name: "Yearly" }))
    await expect(await inspector.findByLabelText("Target date")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Save Target" }))
    await expect(await inspector.findByRole("alert")).toHaveTextContent("Pick a date")
    await userEvent.type(inspector.getByLabelText("Target date"), "2026-08-01")
    await userEvent.click(inspector.getByRole("button", { name: "Monthly" }))
    await expect(await inspector.findByRole("combobox", { name: "Day of month" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Save Target" }))
    await expect(await inspector.findByText("Monthly Target")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Edit" }))
    await userEvent.click(await inspector.findByRole("button", { name: "Weekly" }))
    await expect(await inspector.findByRole("combobox", { name: "Day of week" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Save Target" }))
    await expect(await inspector.findByText("Weekly Target")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Edit" }))
    await userEvent.click(await inspector.findByRole("button", { name: "Custom" }))
    await expect(await inspector.findByRole("combobox", { name: "Custom behavior" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Save Target" }))
    await expect(await inspector.findByText("Custom Target")).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Edit" }))
    const behavior = await inspector.findByRole("combobox", { name: "Custom behavior" })
    await waitFor(() => expect(behavior).toHaveValue("0"))
  }
}

export const ManyInspector: StoryObj = {
  name: "Inspector, several categories",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "many"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select 🍽️ Flexible Spending" }))
    const inspector = await inspectorOf(canvasElement)
    await expect(await inspector.findByRole("heading", { name: "4 Categories Selected" })).toBeVisible()
    await expect(inspector.getByText("🛒 Groceries, 🍽️ Dining Out, ☕ Coffee, ⛽ Gas")).toBeVisible()
    await expect(inspector.queryByRole("button", { name: "Create Target" })).toBeNull()
    await expect(inspector.getByRole("button", { name: /^Underfunded/ })).toBeDisabled()
    await userEvent.click(inspector.getByRole("button", { name: "Assigned Last Month $820.00" }))
    await userEvent.click(inspector.getByRole("button", { name: "Spent Last Month $741.80" }))
    await userEvent.click(inspector.getByRole("button", { name: "Reset Available to $0" }))
    await userEvent.click(inspector.getByRole("button", { name: "Reset Assigned to $0" }))
    await waitFor(() => expect(inspector.getByRole("button", { name: "Reset Assigned to $0" })).toBeDisabled())
  }
}

const rowNamed = (canvasElement: HTMLElement, text: string): HTMLElement => {
  const found = within(canvasElement).getByText(text).closest("tr")

  if (!(found instanceof HTMLElement)) throw new Error(`no row for ${text}`)

  return found
}

const drag = async (canvasElement: HTMLElement, from: string, to: string) => {
  await fireEvent.dragStart(rowNamed(canvasElement, from))
  await waitFor(() => expect(getComputedStyle(rowNamed(canvasElement, from)).opacity).toBe("0.4"))
  await fireEvent.dragOver(rowNamed(canvasElement, to))
  await fireEvent.dragOver(rowNamed(canvasElement, to))
  await waitFor(() => expect(getComputedStyle(rowNamed(canvasElement, to)).boxShadow).toContain("0px 2px 0px"))
  await fireEvent.drop(rowNamed(canvasElement, to))
  await fireEvent.dragEnd(rowNamed(canvasElement, from))
}

const order = (canvasElement: HTMLElement): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tbody")].map((body) => body.getAttribute("aria-label") ?? "")

export const Reordering: StoryObj = {
  name: "Budget table, dragging to reorder",
  render: (_args, { globals }: Context) => Programs.budgetTable(appearanceOf(globals), "reorder"),
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("table", { name: "Budget" })
    await drag(canvasElement, "☕ Coffee", "🛒 Groceries")
    await waitFor(() =>
      expect(
        within(canvas.getByRole("rowgroup", { name: "🍽️ Flexible Spending" })).getAllByRole("button", {
          name: /^Rename/
        })[0]
      ).toHaveAccessibleName("Rename ☕ Coffee")
    )
    await drag(canvasElement, "☕ Coffee", "📅 Annual Bills")
    await waitFor(() =>
      expect(
        within(canvas.getByRole("rowgroup", { name: "📅 Annual Bills" })).getAllByRole("button", { name: /^Rename/ })[0]
      ).toHaveAccessibleName("Rename ☕ Coffee")
    )
    await fireEvent.dragStart(rowNamed(canvasElement, "☕ Coffee"))
    await fireEvent.dragOver(rowNamed(canvasElement, "☕ Coffee"))
    await fireEvent.drop(rowNamed(canvasElement, "☕ Coffee"))
    await drag(canvasElement, "🎁 Saving For", "🏠 Fixed Bills")
    await waitFor(() => expect(order(canvasElement)[0]).toBe("🎁 Saving For"))
    await fireEvent.dragStart(rowNamed(canvasElement, "🎁 Saving For"))
    await fireEvent.dragOver(rowNamed(canvasElement, "🎁 Saving For"))
    await fireEvent.drop(rowNamed(canvasElement, "🎁 Saving For"))
    await expect(order(canvasElement)[0]).toBe("🎁 Saving For")
    const source = rowNamed(canvasElement, "🏠 Fixed Bills")
    await fireEvent.dragStart(source)
    await waitFor(() => expect(canvas.queryByText("🏠 Rent")).toBeNull())
    await fireEvent.dragEnd(source)
    await expect(await canvas.findByText("🏠 Rent")).toBeVisible()
  }
}

export const Loading: StoryObj = {
  name: "Budget screen, loading",
  render: (_args, { globals }: Context) =>
    Programs.budgetScreen(
      appearanceOf(globals),
      "loading",
      SampleBudget.groups,
      SampleBudget.february,
      undefined,
      true,
      true
    ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Loading the budget" })).toBeVisible()
    await expect(canvas.queryByRole("table", { name: "Budget" })).toBeNull()
  }
}

export const Phone: StoryObj = {
  parameters: { layout: "centered" },
  name: "Budget screen on a phone",
  render: (_args, { globals }: Context) => Programs.phoneBudget(appearanceOf(globals), "screen"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = within(await canvas.findByRole("table", { name: "Budget" }))
    await expect(table.getByRole("columnheader", { name: "Assigned" })).toBeVisible()
    await expect(table.getByRole("columnheader", { name: "Available" })).toBeVisible()
    await expect(table.queryByRole("columnheader", { name: "Activity" })).toBeNull()
    await expect(table.queryByRole("checkbox")).toBeNull()
    await expect(canvas.queryByRole("complementary", { name: "Inspector" })).toBeNull()
    await expect(canvas.queryByRole("dialog", { name: "Inspector" })).toBeNull()

    await fireEvent.click(rowNamed(canvasElement, "🎄 Gifts"))
    const sheet = within(await canvas.findByRole("dialog", { name: "Inspector" }))
    await expect(await sheet.findByRole("heading", { name: "🎄 Gifts" })).toBeVisible()
    await expect(sheet.getByText("Yearly Target")).toBeVisible()
    await userEvent.click(sheet.getByRole("button", { name: "Close inspector" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Inspector" })).toBeNull())

    const quick = canvas.getByRole("group", { name: "Show categories" })
    await expect(quick.scrollWidth).toBeGreaterThan(quick.clientWidth)
    await expect(getComputedStyle(quick).overflowX).toBe("auto")
    await expect(canvasElement.querySelector("table")?.getBoundingClientRect().width).toBeLessThanOrEqual(390)
  }
}

export const PhoneAssign: StoryObj = {
  parameters: { layout: "centered" },
  name: "Budget screen on a phone, assigning from the keypad sheet",
  render: (_args, { globals }: Context) => Programs.phoneBudget(appearanceOf(globals), "assign"),
  play: async ({ canvas, userEvent }) => {
    const table = within(await canvas.findByRole("table", { name: "Budget" }))
    await userEvent.click(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $0.00" }))
    const sheet = within(await canvas.findByRole("dialog", { name: "Assign to 🎄 Gifts" }))
    await expect(table.queryByRole("textbox")).toBeNull()
    await waitFor(() => expect(sheet.getByRole("status", { name: "Assigned amount" })).toHaveTextContent("$0.00"))
    await userEvent.click(sheet.getByRole("button", { name: "Done" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: /^Assign to/ })).toBeNull())
    await expect(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $0.00" })).toBeVisible()

    await userEvent.click(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $0.00" }))
    const again = within(await canvas.findByRole("dialog", { name: "Assign to 🎄 Gifts" }))
    await userEvent.click(again.getByRole("button", { name: "Assign $400.00 more to reach the target" }))
    await expect(await table.findByRole("button", { name: "Assigned to 🎄 Gifts: $400.00" })).toBeVisible()

    await userEvent.click(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $400.00" }))
    const typing = within(await canvas.findByRole("dialog", { name: "Assign to 🎄 Gifts" }))
    await userEvent.click(typing.getByRole("button", { name: "Take from what's assigned" }))
    await userEvent.click(typing.getByRole("button", { name: "5" }))
    await userEvent.click(typing.getByRole("button", { name: "0" }))
    await userEvent.click(typing.getByRole("button", { name: "Delete the last digit" }))
    await userEvent.click(typing.getByRole("button", { name: "0" }))
    await waitFor(() => expect(typing.getByRole("status", { name: "Assigned amount" })).toHaveTextContent("− $50"))
    await userEvent.click(typing.getByRole("button", { name: "Done" }))
    await expect(await table.findByRole("button", { name: "Assigned to 🎄 Gifts: $350.00" })).toBeVisible()

    await userEvent.click(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $350.00" }))
    const details = within(await canvas.findByRole("dialog", { name: "Assign to 🎄 Gifts" }))
    await userEvent.click(details.getByRole("button", { name: "Details" }))
    const inspector = within(await canvas.findByRole("dialog", { name: "Inspector" }))
    await expect(await inspector.findByRole("heading", { name: "🎄 Gifts" })).toBeVisible()
    await userEvent.click(inspector.getByRole("button", { name: "Close inspector" }))

    await userEvent.click(table.getByRole("button", { name: "Assigned to 🎄 Gifts: $350.00" }))
    const last = within(await canvas.findByRole("dialog", { name: "Assign to 🎄 Gifts" }))
    await userEvent.click(last.getByRole("button", { name: "Snooze target" }))
    await expect(await last.findByRole("button", { name: "Wake target" })).toBeVisible()
    await expect(last.queryByRole("button", { name: /more to reach the target/ })).toBeNull()
    await userEvent.click(last.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: /^Assign to/ })).toBeNull())

    await userEvent.click(table.getByRole("button", { name: "Assigned to 🛒 Groceries: $500.00" }))
    const open = within(await canvas.findByRole("dialog", { name: "Assign to 🛒 Groceries" }))
    await userEvent.click(open.getByRole("button", { name: "1" }))
    await userEvent.click(open.getByRole("button", { name: "2" }))
    await userEvent.click(open.getByRole("button", { name: "5" }))
    await waitFor(() => expect(open.getByRole("status", { name: "Assigned amount" })).toHaveTextContent("$125"))
    await userEvent.keyboard("x")
    await expect(open.getByRole("status", { name: "Assigned amount" })).toHaveTextContent("$125")
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: /^Assign to/ })).toBeNull())
    await expect(table.getByRole("button", { name: "Assigned to 🛒 Groceries: $500.00" })).toBeVisible()

    await userEvent.click(table.getByRole("button", { name: /^Assigned to ☕ Coffee/ }))
    const plain = within(await canvas.findByRole("dialog", { name: "Assign to ☕ Coffee" }))
    await expect(plain.queryByRole("button", { name: /target/ })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Close" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: /^Assign to/ })).toBeNull())
  }
}

const swipe = async (element: Element, from: number, to: number) => {
  await fireEvent.pointerDown(element, { screenX: from, screenY: 400, pointerId: 1, isPrimary: true })
  await fireEvent.pointerUp(element, { screenX: to, screenY: 410, pointerId: 1, isPrimary: true })
}

export const PhoneSwipe: StoryObj = {
  parameters: { layout: "centered" },
  name: "Budget screen on a phone, swiping changes the month and the month to cover from",
  render: (_args, { globals }: Context) => Programs.phoneBudget(appearanceOf(globals), "swipe"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = await canvas.findByRole("table", { name: "Budget" })
    await swipe(table, 300, 120)
    await waitFor(() => expect(canvas.getByText("March 2026")).toBeVisible())
    await swipe(table, 120, 300)
    await waitFor(() => expect(canvas.getByText("February 2026")).toBeVisible())
    await swipe(table, 300, 260)
    await expect(canvas.getByText("February 2026")).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Cover all overspending" }))
    const panel = await canvas.findByRole("dialog", { name: "Cover overspending" })
    await swipe(panel, 300, 120)
    await waitFor(() => expect(within(panel).getByText("From March 2026")).toBeVisible())
    await expect(canvasElement.textContent).toContain("February 2026")
  }
}

export const PhoneEmpty: StoryObj = {
  parameters: { layout: "centered" },
  name: "Budget screen on a phone, empty",
  render: (_args, { globals }: Context) =>
    Programs.phoneBudget(appearanceOf(globals), "empty", [], SampleBudget.emptyMonth),
  play: async ({ canvas }) => {
    const empty = await canvas.findByRole("cell", { name: /No categories/ })
    await expect(empty).toHaveAttribute("colspan", "4")
  }
}

const observedOnce = async (element: HTMLElement) => {
  const observer = new ResizeObserver(() => element.setAttribute("data-observed", ""))
  observer.observe(element)
  await waitFor(() => expect(element.hasAttribute("data-observed")).toBe(true))
  observer.disconnect()
}

const insideWindow = (panel: HTMLElement) => {
  const box = panel.getBoundingClientRect()
  const room = document.documentElement

  return box.left >= 0 && box.top >= 0 && box.right <= room.clientWidth && box.bottom <= room.clientHeight
}

const lastCategory = (canvasElement: HTMLElement): string => {
  const rows = canvasElement.querySelectorAll("tr[data-category]")
  const last = rows.item(rows.length - 1)
  const button = last.querySelector('button[aria-label^="Rename "]')

  return (button?.getAttribute("aria-label") ?? "").slice("Rename ".length)
}

const overlapping = (canvasElement: HTMLElement): ReadonlyArray<string> =>
  [...canvasElement.querySelectorAll("tr[data-category]")].flatMap((row) => {
    const icon = row.querySelector('[role="img"][title]')
    const status = icon?.parentElement?.nextElementSibling

    if (icon === null || status === null || status === undefined) return []

    return icon.getBoundingClientRect().right > status.getBoundingClientRect().left
      ? [row.getAttribute("data-category") ?? ""]
      : []
  })

export const Edges: StoryObj = {
  name: "Budget screen, popovers stay inside the window",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "edges"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await canvas.findByRole("table", { name: "Budget" })
    await expect(overlapping(canvasElement)).toEqual([])
    await expect(
      [...canvasElement.querySelectorAll("tr[data-category] button[aria-label^='Rename ']")].filter(
        (name) => name.getBoundingClientRect().width < 20
      )
    ).toEqual([])
    const name = lastCategory(canvasElement)
    const available = canvas.getByRole("button", { name: new RegExp(`^Available in ${name}`) })
    available.scrollIntoView({ block: "end" })
    await userEvent.click(available)
    const moving = await canvas.findByRole("dialog", { name: `Move money for ${name}` })
    await waitFor(() => expect(insideWindow(moving)).toBe(true))
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: new RegExp(`^Activity in ${name}`) }))
    const activity = await canvas.findByRole("dialog", { name: `Activity in ${name}` })
    await waitFor(() => expect(insideWindow(activity)).toBe(true))
    await observedOnce(activity)
    activity.style.setProperty("translate", "2000px 2000px")
    window.dispatchEvent(new Event("resize"))
    await waitFor(() => expect(insideWindow(activity)).toBe(true))
  }
}

export const PhoneEdges: StoryObj = {
  parameters: { layout: "centered" },
  name: "Budget screen on a phone, popovers stay inside the window",
  render: (_args, { globals }: Context) => Programs.phoneBudget(appearanceOf(globals), "edges"),
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("table", { name: "Budget" })
    await userEvent.click(canvas.getByRole("button", { name: /^Available in 🛒 Groceries/ }))
    const moving = await canvas.findByRole("dialog", { name: "Move money for 🛒 Groceries" })
    await waitFor(() => expect(insideWindow(moving)).toBe(true))
    await userEvent.selectOptions(within(moving).getByRole("combobox", { name: "To" }), "☕ Coffee  $2.00")
    await expect(within(moving).getByRole("combobox", { name: "To" })).toHaveDisplayValue("☕ Coffee  $2.00")
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: /^Move money/ })).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "$1,823.00 Ready to Assign" }))
    const breakdown = await canvas.findByRole("dialog", { name: "Ready to Assign Breakdown" })
    await waitFor(() => expect(insideWindow(breakdown)).toBe(true))
  }
}

export const CoveringAll: StoryObj = {
  name: "Budget screen, covering all the overspending from one source then another",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "covering"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cover all overspending" }))
    const panel = within(await canvas.findByRole("dialog", { name: "Cover overspending" }))
    await expect(panel.getByRole("list", { name: "Overspent categories" })).toHaveTextContent("⚡ Electricity-$15.00")
    await expect(panel.getByRole("status")).toHaveTextContent("$80.00")
    await userEvent.click(panel.getByRole("combobox", { name: /^Cover from/ }))
    await waitFor(() => expect(panel.getByRole("combobox", { name: /^Cover from/ })).toHaveValue(""))
    await userEvent.type(panel.getByRole("combobox", { name: /^Cover from/ }), "coff")
    await waitFor(() => expect(panel.queryByRole("option", { name: /^Ready to Assign/ })).toBeNull())
    await userEvent.keyboard("{Enter}")
    await userEvent.click(await panel.findByRole("button", { name: "Cover $2.00" }))
    await waitFor(() => expect(panel.getByRole("status")).toHaveTextContent("$78.00"))
    await userEvent.click(await panel.findByRole("button", { name: "Cover $78.00" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Cover overspending" })).toBeNull())
    await expect(canvas.queryByRole("button", { name: "Cover all overspending" })).toBeNull()
  }
}

export const CoveringFromLater: StoryObj = {
  name: "Budget screen, covering overspending with money assigned in later months",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "covering-later"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cover all overspending" }))
    const panel = within(await canvas.findByRole("dialog", { name: "Cover overspending" }))
    const months = within(panel.getByRole("group", { name: "Month to cover from" }))
    await expect(months.getByText("From February 2026")).toBeVisible()
    await expect(months.getByRole("button", { name: "Earlier month" })).toBeDisabled()
    await userEvent.click(months.getByRole("button", { name: "Later month" }))
    await waitFor(() => expect(months.getByText("From March 2026")).toBeVisible())
    await expect(panel.getByRole("combobox", { name: /^Cover from/ })).toHaveValue("🍽️ Dining Out")
    await expect(panel.getByRole("button", { name: "Cover $80.00" })).toBeVisible()
    await userEvent.keyboard("{x}{ArrowLeft}")
    await waitFor(() => expect(months.getByText("From February 2026")).toBeVisible())
    await userEvent.keyboard("{ArrowRight}")
    await waitFor(() => expect(months.getByText("From March 2026")).toBeVisible())
    await userEvent.keyboard("{ArrowRight}")
    await waitFor(() => expect(months.getByText("From April 2026")).toBeVisible())
    await expect(months.getByRole("button", { name: "Later month" })).toBeDisabled()
    await userEvent.click(panel.getByRole("button", { name: "Cover $60.00" }))
    await waitFor(() => expect(panel.getByRole("status")).toHaveTextContent("$20.00"))
    await expect(panel.getByText("Nothing is assigned in April 2026 to cover with.")).toBeVisible()
    await userEvent.click(months.getByRole("button", { name: "Earlier month" }))
    await userEvent.click(await panel.findByRole("button", { name: "Cover $20.00" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Cover overspending" })).toBeNull())
    await expect(canvas.getByRole("button", { name: "$1,823.00 Ready to Assign" })).toBeVisible()
  }
}

export const CoveringFromInspector: StoryObj = {
  name: "Budget screen, an overspent category's inspector warns and covers it",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "covering-inspector"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select ⚡ Electricity" }))
    const inspector = await inspectorOf(canvasElement)
    await expect(await inspector.findByRole("alert")).toHaveTextContent("Overspent by $15.00")
    await userEvent.click(inspector.getByRole("button", { name: "Cover" }))
    const panel = within(await canvas.findByRole("dialog", { name: "Cover overspending" }))
    await expect(panel.getByRole("list", { name: "Overspent categories" })).toHaveTextContent("⚡ Electricity-$15.00")
    await userEvent.click(panel.getByRole("button", { name: "Done" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Cover overspending" })).toBeNull())
  }
}

export const CoveringFromNothing: StoryObj = {
  name: "Budget screen, nothing has money to cover overspending with",
  render: (_args, { globals }: Context) =>
    Programs.budgetScreen(
      appearanceOf(globals),
      "covering-nothing",
      SampleBudget.groups,
      {
        ...SampleBudget.february,
        leftover: dollars(0),
        inflows: dollars(0),
        categories: SampleBudget.february.categories.map((entry) =>
          entry.available > 0 ? { ...entry, available: dollars(0) } : entry
        )
      },
      {
        ...Programs.budgetUi,
        opened: { _tag: "Covering", scope: null, at: null, from: "", picking: false, query: "" }
      },
      true,
      false,
      []
    ),
  play: async ({ canvas }) => {
    const panel = within(await canvas.findByRole("dialog", { name: "Cover overspending" }))
    await expect(panel.getByText(/No category has money to cover with/)).toBeVisible()
    await expect(panel.queryByRole("group", { name: "Month to cover from" })).toBeNull()
    await expect(panel.queryByRole("button", { name: /^Cover \$/ })).toBeNull()
  }
}

export const EscapeClears: StoryObj = {
  name: "Budget screen, Escape closes what is open, then clears the selection",
  render: (_args, { globals }: Context) => Programs.budgetScreen(appearanceOf(globals), "escape"),
  play: async ({ canvas, userEvent }) => {
    const gifts = await canvas.findByRole("checkbox", { name: "Select 🎄 Gifts" })
    await userEvent.click(gifts)
    await waitFor(() => expect(gifts).toBeChecked())
    await userEvent.click(canvas.getByRole("button", { name: /^Available in 🎄 Gifts/ }))
    await canvas.findByRole("dialog", { name: "Cover overspending" })
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Cover overspending" })).toBeNull())
    await expect(gifts).toBeChecked()
    await userEvent.click(gifts.closest("tr") ?? gifts)
    await expect(canvas.getByRole("checkbox", { name: "Select 🎄 Gifts" })).toBeChecked()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.getByRole("checkbox", { name: "Select 🎄 Gifts" })).not.toBeChecked())
  }
}
