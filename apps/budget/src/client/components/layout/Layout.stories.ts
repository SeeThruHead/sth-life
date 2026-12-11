import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../../stories/programs.ts"
import * as SampleAccounts from "../../sample/accounts.ts"
import { Schema } from "effect"
import { CrashScreen } from "@sth-life/framework/client/components/layout/CrashScreen.ts"
import { mount } from "@sth-life/framework/client/stories/mount.ts"

const meta: Meta = { title: "Layout", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const AppLayout: StoryObj = {
  name: "Sidebar and budget",
  render: (_args, { globals }: Context) => Programs.appLayout(appearanceOf(globals), "budget"),
  play: async ({ canvas, userEvent }) => {
    const nav = within(await canvas.findByRole("navigation", { name: "Budget" }))
    await expect(nav.getByText("My Budget")).toBeVisible()
    await expect(nav.getByRole("button", { name: "Budget" })).toHaveAttribute("aria-current", "page")
    await expect(nav.getByRole("button", { name: /^Cash/ })).toHaveTextContent("Cash$12,675.52")
    await expect(nav.getByRole("button", { name: "Main Checking $3,875.52" })).toBeVisible()
    await expect(nav.getByRole("button", { name: "Visa -$1,200.00" })).toBeVisible()
    await expect(nav.getByRole("button", { name: /^Tracking/ })).toBeVisible()
    await expect(nav.getByRole("button", { name: /^Closed/ })).toBeVisible()
    await expect(canvas.getByRole("table", { name: "Budget" })).toBeVisible()

    await userEvent.click(nav.getByRole("button", { name: /^Cash/ }))
    await waitFor(() => expect(nav.queryByRole("button", { name: /^Main Checking/ })).toBeNull())
    await userEvent.click(nav.getByRole("button", { name: /^Cash/ }))
    await userEvent.click(await nav.findByRole("button", { name: /^Main Checking/ }))
    await waitFor(() =>
      expect(nav.getByRole("button", { name: /^Main Checking/ })).toHaveAttribute("aria-current", "page")
    )
    await expect(await canvas.findByRole("heading", { name: "Main Checking" })).toBeVisible()
    await userEvent.click(nav.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await userEvent.click(nav.getByRole("button", { name: "All Accounts" }))
    await expect(await canvas.findByRole("heading", { name: "All Accounts" })).toBeVisible()
    await userEvent.click(nav.getByRole("button", { name: "Budget" }))
    await expect(await canvas.findByRole("table", { name: "Budget" })).toBeVisible()
  }
}

export const SwitchingBudgets: StoryObj = {
  name: "Switching budgets from the sidebar",
  render: (_args, { globals }: Context) => Programs.appLayout(appearanceOf(globals), "switching"),
  play: async ({ canvas, userEvent }) => {
    const nav = within(await canvas.findByRole("navigation", { name: "Budget" }))
    const switcher = nav.getByRole("button", { name: "My Budget Personal Budget" })
    await expect(switcher).toHaveAttribute("aria-expanded", "false")

    await userEvent.click(switcher)
    const menu = within(await nav.findByRole("menu", { name: "Budgets" }))
    await expect(menu.getByRole("menuitemradio", { name: "My Budget" })).toHaveAttribute("aria-checked", "true")
    await expect(menu.getByRole("menuitemradio", { name: "Not started yet" })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: "New budget" })).toBeVisible()

    await userEvent.click(menu.getByRole("menuitemradio", { name: "Household 2025" }))
    await waitFor(() => expect(nav.queryByRole("menu")).toBeNull())
    await userEvent.click(switcher)
    await expect(await nav.findByRole("menuitemradio", { name: "Household 2025" })).toHaveAttribute(
      "aria-checked",
      "true"
    )
  }
}

export const SwitcherOpen: StoryObj = {
  name: "The budget switcher, open",
  render: (_args, { globals }: Context) => Programs.appLayout(appearanceOf(globals), "switcher-open"),
  play: async ({ canvas, userEvent }) => {
    const nav = within(await canvas.findByRole("navigation", { name: "Budget" }))
    await userEvent.click(nav.getByRole("button", { name: "My Budget Personal Budget" }))
    await expect(await nav.findByRole("menu", { name: "Budgets" })).toBeVisible()
  }
}

export const AddAccount: StoryObj = {
  name: "Adding an account",
  render: (_args, { globals }: Context) => Programs.appLayout(appearanceOf(globals), "add-account"),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Add Account" }))
    const dialog = within(await canvas.findByRole("dialog", { name: "Add Account" }))
    await userEvent.click(dialog.getByRole("button", { name: "Add Account" }))
    await expect(await dialog.findByText("Name the account")).toBeVisible()
    await userEvent.type(dialog.getByRole("textbox", { name: "Account name" }), "Tangerine")
    const type = dialog.getByRole("combobox", { name: "Account type" })
    await expect(type).toHaveValue("checking")
    await userEvent.selectOptions(type, "Savings")
    await expect(type).toHaveValue("savings")
    const balance = dialog.getByRole("textbox", { name: "Current balance" })
    await userEvent.clear(balance)
    await userEvent.type(balance, "abc")
    await userEvent.tab()
    await expect(await dialog.findByText("Enter an amount like 1,140 or -152.50")).toBeVisible()
    await userEvent.clear(balance)
    await userEvent.type(balance, "2,500")
    await userEvent.tab()
    await userEvent.click(dialog.getByRole("button", { name: "Add Account" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
    await expect(await canvas.findByRole("button", { name: "Tangerine $2,500.00" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Add Account" }))
    await userEvent.click(
      within(await canvas.findByRole("dialog", { name: "Add Account" })).getByRole("button", { name: "Close" })
    )
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Add Account" }))
    await canvas.findByRole("dialog", { name: "Add Account" })
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
  }
}

export const CashOnly: StoryObj = {
  name: "Sidebar with only budget accounts",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "cash-only", SampleAccounts.accounts.slice(0, 3)),
  play: async ({ canvas }) => {
    const nav = within(await canvas.findByRole("navigation", { name: "Budget" }))
    await expect(nav.getByRole("button", { name: /^Cash/ })).toBeVisible()
    await expect(nav.queryByRole("button", { name: /^Tracking/ })).toBeNull()
    await expect(nav.queryByRole("button", { name: /^Closed/ })).toBeNull()
  }
}

const tabs = async (canvasElement: HTMLElement) => {
  const bar = canvasElement.querySelector("nav:not([aria-label])")

  if (!(bar instanceof HTMLElement)) throw new Error("no tab bar")

  return within(bar)
}

const element = (found: Element | null): HTMLElement => {
  if (!(found instanceof HTMLElement)) throw new Error("no such element")

  return found
}

const fitsAcross = (found: Element | null): boolean =>
  found instanceof HTMLElement && found.scrollWidth <= found.clientWidth

export const Phone: StoryObj = {
  parameters: { layout: "centered" },
  name: "On a phone: tabs, accounts and the register",
  render: (_args, { globals }: Context) => Programs.phoneLayout(appearanceOf(globals), "tour"),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("table", { name: "Budget" })).toBeVisible()
    const bar = await tabs(canvasElement)
    await expect(bar.getByRole("button", { name: "Budget" })).toHaveAttribute("aria-current", "page")
    await expect(canvas.queryByRole("button", { name: "All Accounts" })).toBeNull()

    await userEvent.click(bar.getByRole("button", { name: "Accounts" }))
    const list = within(await canvas.findByRole("navigation", { name: "Budget" }))
    await expect(bar.getByRole("button", { name: "Accounts" })).toHaveAttribute("aria-current", "page")
    await expect(list.getByRole("button", { name: "All Accounts" })).toBeVisible()
    await expect(list.queryByRole("button", { name: "Budget" })).toBeNull()
    await expect(list.queryByRole("button", { name: "Settings" })).toBeNull()

    await userEvent.click(list.getByRole("button", { name: "Main Checking $3,875.52" }))
    await expect(await canvas.findByRole("heading", { name: "Main Checking" })).toBeVisible()
    const register = within(canvas.getByRole("table", { name: "Transactions" }))
    await expect(register.queryByRole("columnheader")).toBeNull()
    await expect(register.queryByRole("checkbox")).toBeNull()
    await expect(register.getAllByText("Netflix")[0]).toBeVisible()
    await expect(fitsAcross(canvasElement.querySelector('[role="table"]'))).toBe(true)

    const netflix = () => element(canvasElement.querySelector('[role="table"] [data-transaction]'))
    await userEvent.click(netflix())
    await waitFor(() => expect(netflix()).toHaveAttribute("aria-selected", "true"))
    await userEvent.click(netflix())
    const existing = within(await canvas.findByRole("row", { name: "Transaction being edited" }))
    await expect(existing.getByRole("combobox", { name: "Payee" })).toHaveValue("ACME Corp")
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("row", { name: "Transaction being edited" })).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    const editing = within(await canvas.findByRole("row", { name: "Transaction being edited" }))
    await expect(editing.getByRole("combobox", { name: "Payee" })).toBeVisible()
    await expect(editing.getByRole("button", { name: /^Category(:|$)/ })).toBeVisible()
    await expect(editing.getByRole("textbox", { name: "Outflow" })).toBeVisible()
    await expect(editing.getByRole("textbox", { name: "Inflow" })).toBeVisible()
    await expect(fitsAcross(canvasElement.querySelector('[role="table"]'))).toBe(true)
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("row", { name: "Transaction being edited" })).toBeNull())

    await userEvent.click(bar.getByRole("button", { name: "Accounts" }))
    await expect(await canvas.findByRole("button", { name: "All Accounts" })).toBeVisible()
    await userEvent.click(bar.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByText("This page comes next.")).toBeVisible()
    await userEvent.click(bar.getByRole("button", { name: "Budget" }))
    await expect(await canvas.findByRole("table", { name: "Budget" })).toBeVisible()
  }
}

const crashed = (reloading: boolean, globals: Globals) =>
  mount<Record<string, never>, { readonly _tag: "Nothing" }>(
    {
      Model: Schema.Struct({}),
      model: {},
      update: (model) => ({ model }),
      view: (_model, h) => CrashScreen(h, { reloading })
    },
    appearanceOf(globals),
    "phone",
    `crash-${String(reloading)}`
  )

export const CrashReloading: StoryObj = {
  name: "After a crash, reloading",
  render: (_args, { globals }: Context) => crashed(true, globals),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Reloading…")
  }
}

export const CrashedAgain: StoryObj = {
  name: "After a second crash, a reload button",
  render: (_args, { globals }: Context) => crashed(false, globals),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Something went wrong")).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Reload" })).toHaveAttribute("href", ".")
  }
}
