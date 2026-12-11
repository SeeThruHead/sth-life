import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../../stories/programs.ts"

const meta: Meta = { title: "Reports", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

const rowNamed = (canvasElement: HTMLElement, name: string) => {
  const found = within(canvasElement).getByRole("rowheader", { name }).closest("tr")

  if (!(found instanceof HTMLElement)) throw new Error(`no row ${name}`)

  return within(found)
}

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
    await expect(rowNamed(canvasElement, "ACME Corp").getByText("$84,000.00")).toBeInTheDocument()
    await expect(rowNamed(canvasElement, "Tax Refund").getAllByText("$1,240.00")).toHaveLength(2)

    await expect(table.getByText("🛒 Groceries")).toBeVisible()
    await userEvent.click(table.getByRole("button", { name: "🍽️ Flexible Spending" }))
    await waitFor(() => expect(table.queryByText("🛒 Groceries")).toBeNull(), { timeout: 5000 })
    await userEvent.click(canvas.getByRole("button", { name: "Collapse all" }))
    await waitFor(() => expect(table.queryByText("🏠 Rent")).toBeNull(), { timeout: 5000 })
    await userEvent.click(canvas.getByRole("button", { name: "Expand all" }))
    await expect(await table.findByText("🛒 Groceries")).toBeVisible()
    await expect(table.getByText("🏠 Rent")).toBeVisible()

    const july = [...canvasElement.querySelectorAll('[data-line="Net Income"] td')][4]
    await expect(july?.textContent).toMatch(/^-\$/)
    await expect(lineOf(canvasElement, "savings").getAllByText(/%$/).length).toBe(14)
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
    frame.scrollTo({ left: 500 })
    const income = within(frame).getByRole("columnheader", { name: "Income" })
    await waitFor(() =>
      expect(income.getBoundingClientRect().left).toBeGreaterThanOrEqual(frame.getBoundingClientRect().left - 1)
    )
  }
}

export const NetWorth: StoryObj = {
  name: "Net worth over time",
  render: (_args, { globals }: Context) => Programs.netWorthReport(appearanceOf(globals), "full", "wide"),
  play: async ({ canvas, userEvent }) => {
    const report = within(await canvas.findByRole("region", { name: "Net worth" }))
    await expect(report.getByText("Net worth, February 2026")).toBeVisible()
    await expect(report.getByRole("img", { name: /^Net worth by month, February 2026 selected/ })).toBeVisible()
    const months = within(report.getByRole("group", { name: "Months" }))
    await expect(months.getAllByRole("button")).toHaveLength(12)
    await expect(months.getByRole("button", { name: "Feb 2026" })).toHaveAttribute("aria-pressed", "true")

    await userEvent.click(months.getByRole("button", { name: "Sep 2025" }))
    await expect(await report.findByText("Net worth, September 2025")).toBeVisible()
    await expect(months.getByRole("button", { name: "Sep 2025" })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(months.getByRole("button", { name: "Mar 2025" }))
    await expect(await report.findByText("Net worth, March 2025")).toBeVisible()
    await expect(report.getAllByText(/^-\$/).length).toBeGreaterThanOrEqual(2)

    const flip = report.getByRole("button", { name: "Flip debt" })
    await expect(flip).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(flip)
    await waitFor(() => expect(flip).toHaveAttribute("aria-pressed", "true"))
  }
}

export const NetWorthPhone: StoryObj = {
  name: "Net worth over time on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) => Programs.netWorthReport(appearanceOf(globals), "phone", "phone"),
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("region", { name: "Net worth" })
    const chart = canvasElement.querySelector("svg[role=img]")

    if (!(chart instanceof SVGElement)) throw new Error("no chart")
    const frame = chart.parentElement

    if (!(frame instanceof HTMLElement)) throw new Error("no frame")
    await expect(chart.getBoundingClientRect().width).toBeLessThanOrEqual(frame.getBoundingClientRect().width)
  }
}

export const Spending: StoryObj = {
  name: "Spending by category",
  render: (_args, { globals }: Context) => Programs.spendingByCategory(appearanceOf(globals), "full", "wide"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const report = within(await canvas.findByRole("region", { name: "Spending by category" }))
    await expect(report.getByRole("heading", { name: "All groups" })).toBeVisible()
    await expect(report.getByRole("img", { name: /^All groups: \$[\d,.]+ spent$/ })).toBeVisible()
    const rows = report.getAllByRole("listitem")
    await expect(rows).toHaveLength(3)
    await expect(within(rows[0] ?? document.body).getByText("🏠 Fixed Bills")).toBeVisible()

    await userEvent.click(report.getByRole("button", { name: /^🍽️ Flexible Spending/ }))
    await expect(await report.findByRole("heading", { name: "🍽️ Flexible Spending" })).toBeVisible()
    await expect(report.getByText("$590.92")).toBeVisible()
    await expect(report.getAllByRole("listitem")).toHaveLength(3)
    await expect(report.getByRole("button", { name: /^🛒 Groceries/ })).toHaveAttribute("aria-disabled", "true")

    await userEvent.click(report.getByRole("button", { name: "All groups" }))
    await expect(await report.findByRole("heading", { name: "All groups" })).toBeVisible()
    const bars = report.getByRole("button", { name: "Bars" })
    await expect(bars).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(bars)
    await waitFor(() => expect(bars).toHaveAttribute("aria-pressed", "true"))
    await expect(report.queryByRole("img")).toBeNull()
    await expect(canvasElement.querySelectorAll("[data-bar]")).toHaveLength(3)
    await userEvent.click(report.getByRole("button", { name: "Donut" }))
    await expect(await report.findByRole("img")).toBeVisible()
    await expect(canvasElement.querySelectorAll("[data-bar]")).toHaveLength(0)
  }
}

export const SpendingPhone: StoryObj = {
  name: "Spending by category on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) => Programs.spendingByCategory(appearanceOf(globals), "phone", "phone"),
  play: async ({ canvas }) => {
    const report = within(await canvas.findByRole("region", { name: "Spending by category" }))
    await expect(report.getAllByRole("listitem")).toHaveLength(3)
  }
}

export const Balances: StoryObj = {
  name: "Balance over time",
  render: (_args, { globals }: Context) => Programs.balanceOverTime(appearanceOf(globals), "full", "wide"),
  play: async ({ canvas, userEvent }) => {
    const report = within(await canvas.findByRole("region", { name: "Balance over time" }))
    await expect(report.getByText("Balance, February 2026")).toBeVisible()
    await expect(report.getByRole("img", { name: /^Balances by month, February 2026 selected/ })).toBeVisible()
    const legend = within(report.getByRole("list", { name: "Balances, February 2026" }))
    await expect(legend.getAllByRole("listitem")).toHaveLength(5)

    const months = within(report.getByRole("group", { name: "Months" }))
    await userEvent.click(months.getByRole("button", { name: "Sep 2025" }))
    await expect(await report.findByText("Balance, September 2025")).toBeVisible()
    await expect(report.getByRole("list", { name: "Balances, September 2025" })).toBeVisible()
    await expect(months.getByRole("button", { name: "Sep 2025" })).toHaveAttribute("aria-pressed", "true")

    const accounts = within(report.getByRole("group", { name: "Accounts" }))
    await userEvent.click(accounts.getByRole("button", { name: "Car Loan" }))
    await waitFor(() => expect(legend.getAllByRole("listitem")).toHaveLength(4))
    await expect(accounts.getByRole("button", { name: "Car Loan" })).toHaveAttribute("aria-pressed", "false")

    const options = within(report.getByRole("group", { name: "Options" }))
    await userEvent.click(options.getByRole("button", { name: "Combine" }))
    await userEvent.click(options.getByRole("button", { name: "Trend" }))
    await waitFor(() =>
      expect(legend.getAllByRole("listitem").map((item) => item.textContent?.split(":")[0])).toEqual([
        "Combined",
        "Trend"
      ])
    )
    await userEvent.click(options.getByRole("button", { name: "Steps" }))
    await waitFor(() => expect(options.getByRole("button", { name: "Steps" })).toHaveAttribute("aria-pressed", "true"))
  }
}

export const BalancesPhone: StoryObj = {
  name: "Balance over time on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) => Programs.balanceOverTime(appearanceOf(globals), "phone", "phone"),
  play: async ({ canvas, userEvent }) => {
    const report = within(await canvas.findByRole("region", { name: "Balance over time" }))
    await expect(report.getByRole("img")).toBeVisible()
    const accounts = within(report.getByRole("group", { name: "Accounts" }))
    await userEvent.click(accounts.getByRole("button", { name: "Chequing" }))
    await userEvent.click(accounts.getByRole("button", { name: "Savings" }))
    await userEvent.click(accounts.getByRole("button", { name: "RRSP" }))
    await expect(
      await report.findByRole("img", { name: /^Balances by month, February 2026 selected: -/ })
    ).toBeVisible()
  }
}

const monthLabelsFit = async (region: HTMLElement) => {
  const strip = within(within(region).getByRole("group", { name: "Months" }))
  const buttons = strip.getAllByRole("button")
  await expect(buttons).toHaveLength(24)

  const labels = buttons
    .map((button) => button.querySelector("span"))
    .filter((label): label is HTMLSpanElement => label !== null && label.textContent !== "")
    .map((label) => label.getBoundingClientRect())

  const edges = within(region).getByRole("group", { name: "Months" }).getBoundingClientRect()
  await expect(labels).toHaveLength(8)
  await expect(labels.every((label) => label.left >= edges.left - 1 && label.right <= edges.right + 1)).toBe(true)
  await expect(labels.slice(1).every((label, at) => label.left >= (labels[at]?.right ?? 0))).toBe(true)
  await expect(strip.getByRole("button", { name: "Feb 2026" })).toHaveAttribute("aria-pressed", "true")
}

export const NetWorthTwoYearsPhone: StoryObj = {
  name: "Net worth over two years on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) =>
    Programs.netWorthReport(appearanceOf(globals), "two-years-phone", "phone", "twoYears"),
  play: async ({ canvas, userEvent }) => {
    const report = await canvas.findByRole("region", { name: "Net worth" })
    await monthLabelsFit(report)
    await expect(within(report).getByRole("button", { name: "Next month" })).toBeDisabled()
    await userEvent.click(within(report).getByRole("button", { name: "Previous month" }))
    await expect(await within(report).findByText("Net worth, January 2026")).toBeVisible()
  }
}

export const BalancesTwoYearsPhone: StoryObj = {
  name: "Balance over two years on a phone",
  parameters: { layout: "centered" },
  render: (_args, { globals }: Context) =>
    Programs.balanceOverTime(appearanceOf(globals), "two-years-phone", "phone", "twoYears"),
  play: async ({ canvas, userEvent }) => {
    const report = await canvas.findByRole("region", { name: "Balance over time" })
    await monthLabelsFit(report)
    await userEvent.click(within(report).getByRole("button", { name: "Mar 2024" }))
    await expect(await within(report).findByText("Balance, March 2024")).toBeVisible()
    await expect(within(report).getByText("–")).toBeVisible()
    await expect(within(report).getByRole("button", { name: "Previous month" })).toBeDisabled()
    await userEvent.click(within(report).getByRole("button", { name: "Next month" }))
    await expect(await within(report).findByText("Balance, April 2024")).toBeVisible()
  }
}
