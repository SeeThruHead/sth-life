import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor, within } from "storybook/test"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../../stories/programs.ts"
import { shiftFor } from "../../lib/placement.ts"
import * as SampleAccounts from "../../sample/accounts.ts"

const meta: Meta = { title: "Transactions", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

const checking = { _tag: "Account" as const, accountId: SampleAccounts.accountId(1) }

const registerOf = async (canvasElement: HTMLElement) =>
  within(await within(canvasElement).findByRole("table", { name: "Transactions" }))

const rowOf = (register: ReturnType<typeof within>, payee: string, date: string) =>
  register.getByRole("checkbox", { name: `Select ${payee} on ${date}` }).closest('[role="row"]')

const element = (found: Element | null): HTMLElement => {
  if (!(found instanceof HTMLElement)) throw new Error("no such row")

  return found
}

export const AccountRegister: StoryObj = {
  name: "Account register",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "register", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Main Checking" })).toBeVisible()
    const header = canvas.getByRole("banner")
    await expect(header).toHaveTextContent("$3,959.51Cleared+-$83.99Uncleared")
    await expect(header).toHaveTextContent("$3,875.52Working Balance")
    const register = await registerOf(canvasElement)
    await expect(register.getByText("Needs a Category")).toBeVisible()
    await expect(register.getByRole("img", { name: "red flag" })).toBeVisible()
    await expect(register.getAllByText("Transfer")).toHaveLength(1)
    await expect(register.getAllByText("Inflow: Ready to Assign")).toHaveLength(2)

    const shell = element(rowOf(register, "Shell Gas", "02/12/2026"))
    await userEvent.click(within(shell).getByRole("button", { name: "Uncleared" }))
    await expect(await within(shell).findByRole("button", { name: "Cleared" })).toBeVisible()
    await userEvent.click(within(shell).getByRole("button", { name: "Cleared" }))
    await expect(await within(shell).findByRole("button", { name: "Uncleared" })).toBeVisible()
    await userEvent.click(
      within(element(rowOf(register, "Hydro One", "02/01/2026"))).getByRole("button", { name: "Reconciled" })
    )
    await userEvent.click(canvas.getByRole("button", { name: "Reconcile" }))
    const reconcile = await canvas.findByRole("dialog", { name: "Reconcile" })
    await expect(reconcile).toHaveTextContent("Is your cleared balance $3,959.51?")
    await userEvent.click(within(reconcile).getByRole("button", { name: "No" }))
    await userEvent.type(await within(reconcile).findByRole("textbox", { name: "Current balance" }), "4000")
    await expect(await within(reconcile).findByText("Adjustment: $40.49")).toBeVisible()
    await userEvent.click(within(reconcile).getByRole("button", { name: "Create Adjustment & Finish" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Reconcile" })).toBeNull())
    const adjusted = element(rowOf(register, "Reconciliation Balance Adjustment", "02/15/2026"))
    await expect(within(adjusted).getByRole("button", { name: "Reconciled" })).toBeVisible()
  }
}

export const Selecting: StoryObj = {
  name: "Selecting transactions",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "selecting", SampleAccounts.accounts, checking),
  play: async ({ canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    const chosen = () => canvasElement.querySelectorAll('[role="row"][aria-selected="true"]')
    await userEvent.click(element(rowOf(register, "Loblaws", "02/13/2026")))
    await waitFor(() => expect(chosen()).toHaveLength(1))
    await userEvent.keyboard("{Shift>}")
    await userEvent.click(element(rowOf(register, "Tim Hortons", "02/10/2026")))
    await userEvent.keyboard("{/Shift}")
    await waitFor(() => expect(chosen()).toHaveLength(4))
    await userEvent.keyboard("{Meta>}")
    await userEvent.click(element(rowOf(register, "Shell Gas", "02/12/2026")))
    await userEvent.keyboard("{/Meta}")
    await waitFor(() => expect(chosen()).toHaveLength(3))
    await userEvent.keyboard("{Control>}")
    await userEvent.click(element(rowOf(register, "Costco", "02/07/2026")))
    await userEvent.keyboard("{/Control}")
    await waitFor(() => expect(chosen()).toHaveLength(4))
    await userEvent.click(register.getByRole("checkbox", { name: "Select all transactions" }))
    await waitFor(() => expect(chosen()).toHaveLength(16))
    await userEvent.click(register.getByRole("checkbox", { name: "Select all transactions" }))
    await waitFor(() => expect(chosen()).toHaveLength(0))
    await userEvent.click(register.getByRole("checkbox", { name: "Select Netflix on 02/11/2026" }))
    await waitFor(() => expect(chosen()).toHaveLength(1))
    await expect(register.getByRole("checkbox", { name: "Select all transactions" })).toHaveAttribute(
      "aria-checked",
      "mixed"
    )
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(chosen()).toHaveLength(0))
  }
}

export const Editing: StoryObj = {
  name: "Adding and editing transactions",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "editing", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    const date = await register.findByLabelText("Date")
    await waitFor(() => expect(register.getByRole("combobox", { name: "Payee" })).toHaveFocus())
    await expect(canvas.queryByRole("button", { name: "Add Transaction" })).toBeNull()
    await expect(register.queryByRole("button", { name: "Delete" })).toBeNull()
    await userEvent.clear(date)
    await userEvent.click(register.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(register.getByLabelText("Date")).toHaveAttribute("aria-invalid", "true"))
    await userEvent.type(register.getByLabelText("Date"), "2026-02-16")
    await userEvent.type(register.getByRole("combobox", { name: "Payee" }), "Indigo")
    await pickCategory(register, userEvent, "☕ Coffee")
    await userEvent.type(register.getByRole("textbox", { name: "Memo" }), "Book")
    await userEvent.type(register.getByRole("textbox", { name: "Inflow" }), "5")
    await userEvent.type(register.getByRole("textbox", { name: "Outflow" }), "24.99")
    await waitFor(() => expect(register.getByRole("textbox", { name: "Inflow" })).toHaveValue(""))
    await userEvent.click(register.getByRole("button", { name: "Save and add another" }))
    await expect(await register.findByRole("checkbox", { name: "Select Indigo on 02/16/2026" })).toBeVisible()
    await waitFor(() => expect(register.getByRole("combobox", { name: "Payee" })).toHaveValue(""))
    await userEvent.type(register.getByRole("combobox", { name: "Payee" }), "Transfer: Visa")
    await userEvent.type(register.getByRole("textbox", { name: "Outflow" }), "200")
    await userEvent.keyboard("{Enter}")
    await expect(await register.findByRole("checkbox", { name: "Select Transfer: Visa on 02/15/2026" })).toBeVisible()
    await expect(await canvas.findByRole("button", { name: "Add Transaction" })).toBeVisible()

    const netflix = element(rowOf(register, "Netflix", "02/11/2026"))
    await userEvent.click(netflix)
    await userEvent.click(element(rowOf(register, "Netflix", "02/11/2026")))
    const outflow = await register.findByRole("textbox", { name: "Outflow" })
    await expect(outflow).toHaveValue("15.99")
    await expect(register.getByRole("button", { name: "Delete" })).toBeVisible()
    await userEvent.selectOptions(register.getByRole("combobox", { name: "Flag" }), "Red flag")
    await expect(register.getByRole("combobox", { name: "Flag" })).toHaveValue("red")
    await userEvent.clear(outflow)
    await userEvent.type(outflow, "+2")
    await userEvent.keyboard("{Enter}")
    await expect(await register.findByText("$17.99")).toBeVisible()

    await userEvent.click(element(rowOf(register, "Netflix", "02/11/2026")))
    const editingBox = await register.findByRole("checkbox", { name: "Select the transaction being edited" })
    await userEvent.click(editingBox)
    await waitFor(() =>
      expect(register.getByRole("checkbox", { name: "Select the transaction being edited" })).toHaveAttribute(
        "aria-checked",
        "false"
      )
    )
    await userEvent.type(register.getByRole("textbox", { name: "Memo" }), " changed")
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(register.queryByRole("textbox", { name: "Memo" })).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    await userEvent.click(await register.findByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(register.queryByRole("combobox", { name: "Payee" })).toBeNull())

    await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
    await expect(await register.findByText("$15.99")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }))
    await expect(await register.findByText("$17.99")).toBeVisible()
  }
}

type Pointer = { readonly pointer: (input: object) => Promise<void> }

const pointInside = (target: HTMLElement) => {
  const box = target.getBoundingClientRect()

  const visible = Math.min(box.right, document.documentElement.clientWidth) - box.left

  return { clientX: Math.round(box.left + Math.min(200, visible / 2)), clientY: Math.round(box.top + box.height / 2) }
}

const rightClick = async (target: HTMLElement, userEvent: Pointer) => {
  const point = pointInside(target)
  await userEvent.pointer({ keys: "[MouseRight]", target, coords: point })
  const menu = await within(document.body).findByRole("menu", { name: "Transaction actions" })
  const placed = element(menu.parentElement).getBoundingClientRect()
  const room = { width: window.innerWidth, height: window.innerHeight }

  const opened = {
    left: point.clientX,
    top: point.clientY,
    right: point.clientX + placed.width,
    bottom: point.clientY + placed.height
  }

  const cursor = { left: point.clientX, top: point.clientY, right: point.clientX, bottom: point.clientY }
  const shift = shiftFor("cursor", opened, cursor, room)
  await expect({ left: Math.round(placed.left), top: Math.round(placed.top) }).toEqual({
    left: Math.round(point.clientX + shift.dx),
    top: Math.round(point.clientY + shift.dy)
  })
  await expect(placed.bottom).toBeLessThanOrEqual(room.height)
  await expect(placed.right).toBeLessThanOrEqual(room.width)
}

export const Scheduled: StoryObj = {
  name: "Scheduled transactions",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "scheduled", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    const scheduled = within(await register.findByRole("rowgroup", { name: "Scheduled" }))
    await expect(scheduled.getByRole("row", { name: "Landlord 03/01/2026" })).toHaveTextContent("Every month")
    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    const repeat = await canvas.findByRole("combobox", { name: "Repeat" })
    await expect(repeat).toHaveValue("never")
    await userEvent.selectOptions(repeat, "Every 2 weeks")
    await userEvent.type(register.getByRole("combobox", { name: "Payee" }), "Gym")
    await userEvent.type(register.getByRole("textbox", { name: "Outflow" }), "50")
    await userEvent.click(register.getByRole("button", { name: "Save" }))
    await expect(await register.findByRole("alert")).toHaveTextContent("A schedule starts after today")
    const date = register.getByLabelText("Date")
    await userEvent.clear(date)
    await userEvent.type(date, "2026-02-16")
    await userEvent.click(register.getByRole("button", { name: "Save" }))
    await expect(await scheduled.findByRole("row", { name: "Gym 02/16/2026" })).toHaveTextContent("Every 2 weeks")
    await userEvent.click(scheduled.getByRole("button", { name: "Enter Landlord now" }))
    await waitFor(() => expect(scheduled.queryByRole("row", { name: "Landlord 03/01/2026" })).toBeNull())
    await expect(await register.findByRole("checkbox", { name: "Select Landlord on 02/15/2026" })).toBeVisible()
  }
}

export const ScheduledPhone: StoryObj = {
  name: "Scheduled transactions on the phone",
  render: (_args, { globals }: Context) => Programs.phoneLayout(appearanceOf(globals), "scheduled", checking),
  play: async ({ canvas, userEvent }) => {
    const scheduled = within(await canvas.findByRole("rowgroup", { name: "Scheduled" }))
    const enter = scheduled.getByRole("button", { name: "Enter Landlord now" })
    await expect(enter).toHaveTextContent("Enter")
    await userEvent.click(enter)
    await waitFor(() => expect(canvas.queryByRole("rowgroup", { name: "Scheduled" })).toBeNull())
  }
}

type Canvas = ReturnType<typeof within>

type Typist = Parameters<NonNullable<StoryObj["play"]>>[0]["userEvent"]

const categoryField = /^Category(:|$)/

const fieldOf = async (scope: Canvas) =>
  (await scope.findAllByLabelText(categoryField))[0] ?? scope.getByText("Category")

const pickerOf = async (scope: Canvas, userEvent: Typist) => {
  await userEvent.click(await fieldOf(scope))

  return within(await scope.findByRole("dialog", { name: "Choose category" }))
}

const searchOf = async (scope: Canvas, picker: Canvas) =>
  picker.queryByRole("searchbox", { name: "Search categories" }) ?? (await fieldOf(scope))

const pickCategory = async (scope: Canvas, userEvent: Typist, name: string) => {
  const picker = await pickerOf(scope, userEvent)
  const matches = picker.getAllByRole("option", { name: new RegExp(`^${name}( |$)`) })
  await userEvent.click(matches.at(-1) ?? picker.getByText(name))
}

const pickSplit = async (scope: Canvas, userEvent: Typist) => pickCategory(scope, userEvent, "Split")

const fillLines = async (scope: Canvas, userEvent: Typist, second: string) => {
  const first = within(await scope.findByLabelText("Split line 1"))
  const other = within(await scope.findByLabelText("Split line 2"))
  await pickCategory(first, userEvent, "🛒 Groceries")
  await userEvent.clear(first.getByRole("textbox", { name: "Outflow" }))
  await userEvent.type(first.getByRole("textbox", { name: "Outflow" }), "100")
  const picker = await pickerOf(other, userEvent)
  await userEvent.type(await searchOf(other, picker), "gas")
  await waitFor(() => expect(picker.queryByRole("option", { name: /^Inflow/ })).toBeNull())
  await userEvent.keyboard("{Enter}")
  await waitFor(async () => expect((await fieldOf(other)).getAttribute("aria-label")).toBe("Category: ⛽ Gas"))
  await userEvent.clear(other.getByRole("textbox", { name: "Outflow" }))
  await userEvent.type(other.getByRole("textbox", { name: "Outflow" }), second)
}

const startSplit = async (canvas: Canvas, scope: Canvas, userEvent: Typist) => {
  await userEvent.click(await canvas.findByRole("button", { name: "Add Transaction" }))
  await userEvent.type(await scope.findByRole("combobox", { name: "Payee" }), "Costco")
  await userEvent.type(scope.getByRole("textbox", { name: "Outflow" }), "150")
  await pickSplit(scope, userEvent)
}

export const Splitting: StoryObj = {
  name: "Splitting a transaction",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "scheduled", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    await startSplit(canvas, register, userEvent)
    await fillLines(register, userEvent, "40")
    await expect(await register.findByText("Remaining -$10.00")).toBeVisible()
    await userEvent.click(register.getByRole("button", { name: "Save" }))
    await expect(await register.findByRole("alert")).toHaveTextContent("must add up")
    await userEvent.click(register.getByRole("button", { name: "Add line" }))
    const third = within(await register.findByLabelText("Split line 3"))
    await userEvent.type(third.getByRole("textbox", { name: "Inflow" }), "5")
    await userEvent.type(third.getByRole("textbox", { name: "Memo" }), "refund")
    await expect(await register.findByText("Remaining -$15.00")).toBeVisible()
    await userEvent.click(register.getByRole("button", { name: "Remove split line 3" }))
    await fillLines(register, userEvent, "50")
    await userEvent.click(register.getByRole("button", { name: "Save" }))
    await expect(await register.findByRole("row", { name: "Split: 🛒 Groceries" })).toHaveTextContent("$100.00")
    await expect(register.getByRole("row", { name: "Split: ⛽ Gas" })).toHaveTextContent("$50.00")
    await userEvent.click(register.getByRole("button", { name: "Hide the split lines" }))
    await waitFor(() => expect(register.queryByRole("row", { name: "Split: ⛽ Gas" })).toBeNull())
    await userEvent.click(await register.findByRole("button", { name: "Show the split lines" }))
    await expect(await register.findByRole("row", { name: "Split: ⛽ Gas" })).toHaveTextContent(
      "Flexible Spending: ⛽ Gas"
    )
  }
}

export const SplittingPhone: StoryObj = {
  name: "Splitting a transaction on the phone",
  render: (_args, { globals }: Context) => Programs.phoneLayout(appearanceOf(globals), "scheduled", checking),
  play: async ({ canvas, userEvent }) => {
    await startSplit(canvas, canvas, userEvent)
    const page = within(await canvas.findByRole("dialog", { name: "Split Transaction" }))
    await fillLines(page, userEvent, "40")
    await userEvent.click(page.getByRole("button", { name: "Done" }))
    await expect(await page.findByRole("alert")).toHaveTextContent("must add up")
    await fillLines(page, userEvent, "50")
    await userEvent.click(page.getByRole("button", { name: "Done" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Edit split" }))
    const reopened = within(await canvas.findByRole("dialog", { name: "Split Transaction" }))
    await userEvent.click(reopened.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByLabelText("Split: ⛽ Gas")).toHaveTextContent("-$50.00")
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(canvas.queryByRole("button", { name: "Edit split" })).toBeNull())
    await expect(await canvas.findByLabelText("Split: 🛒 Groceries")).toHaveTextContent("-$100.00")
  }
}

export const SplitStopped: StoryObj = {
  name: "Splitting money in, then stopping, on the phone",
  render: (_args, { globals }: Context) => Programs.phoneLayout(appearanceOf(globals), "scheduled", checking),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Add Transaction" }))
    await userEvent.type(await canvas.findByRole("textbox", { name: "Inflow" }), "80")
    await pickSplit(canvas, userEvent)
    const page = within(await canvas.findByRole("dialog", { name: "Split Transaction" }))
    const first = within(await page.findByLabelText("Split line 1"))
    await expect(first.getByRole("textbox", { name: "Inflow" })).toHaveValue("80")
    await userEvent.type(first.getByRole("textbox", { name: "Inflow" }), "0")
    await expect(await page.findByText("Remaining -$720.00")).toBeVisible()
    await userEvent.type(first.getByRole("textbox", { name: "Memo" }), "refund")
    await expect(first.getByRole("textbox", { name: "Memo" })).toHaveValue("refund")
    await userEvent.clear(first.getByRole("textbox", { name: "Inflow" }))
    await userEvent.type(first.getByRole("textbox", { name: "Inflow" }), "80")
    await pickCategory(first, userEvent, "🛒 Groceries")
    await userEvent.click(page.getByRole("button", { name: "Remove split line 2" }))
    await userEvent.click(page.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByLabelText("Split: 🛒 Groceries")).toHaveTextContent("$80.00")
    await userEvent.click(canvas.getByRole("button", { name: "Edit split" }))
    const again = within(await canvas.findByRole("dialog", { name: "Split Transaction" }))
    await userEvent.click(again.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Split Transaction" })).toBeNull())
    await expect(await fieldOf(canvas)).toHaveAttribute("aria-label", "Category")
  }
}

export const ClosingAccounts: StoryObj = {
  name: "Closing and reopening an account",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "closing", SampleAccounts.accounts, {
      _tag: "Account",
      accountId: SampleAccounts.accountId(5)
    }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Reopen Account" }))
    await expect(await canvas.findByRole("button", { name: "Add Transaction" })).toBeVisible()
    await userEvent.click(await canvas.findByRole("button", { name: "Close Account" }))
    await expect(await canvas.findByRole("button", { name: "Reopen Account" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Add Transaction" })).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Reconcile" })).toBeNull()
  }
}

export const ClosingRefused: StoryObj = {
  name: "Closing an account that still holds money",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "closing-refused", SampleAccounts.accounts, checking),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Close Account" }))
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      /^Main Checking holds \$[\d,.]+\. Bring it to \$0\.00 before closing it\.$/
    )
  }
}

export const Menu: StoryObj = {
  name: "Right-click menu",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "menu", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    const walmart = () => element(rowOf(register, "Walmart", "02/06/2026"))
    await rightClick(walmart(), userEvent)
    const menu = within(await canvas.findByRole("menu", { name: "Transaction actions" }))
    await userEvent.click(menu.getByRole("menuitem", { name: "Categorize" }))
    await userEvent.click(
      within(await canvas.findByRole("menu", { name: "Categorize" })).getByRole("menuitem", { name: "🛒 Groceries" })
    )
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull())
    await expect(within(walmart()).getByText("🛒 Groceries")).toBeVisible()

    await rightClick(walmart(), userEvent)
    await userEvent.hover(await canvas.findByRole("menuitem", { name: "Flag" }))
    await userEvent.click(
      within(await canvas.findByRole("menu", { name: "Flag" })).getByRole("menuitem", { name: "Purple" })
    )
    await expect(await within(walmart()).findByRole("img", { name: "purple flag" })).toBeVisible()
    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Flag" }))
    await userEvent.click(
      within(await canvas.findByRole("menu", { name: "Flag" })).getByRole("menuitem", { name: "Clear Flag" })
    )
    await waitFor(() => expect(within(walmart()).queryByRole("img", { name: "purple flag" })).toBeNull())

    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Edit Memo" }))
    const memo = await canvas.findByRole("textbox", { name: "Memo for the selected transactions" })
    await userEvent.keyboard("{Enter}")
    await expect(canvas.getByRole("menu", { name: "Edit Memo" })).toBeVisible()
    await userEvent.type(memo, "Paper towels{Enter}")
    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Edit Memo" }))
    await userEvent.type(
      await canvas.findByRole("textbox", { name: "Memo for the selected transactions" }),
      "x{Escape}"
    )
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull())
    await expect(await within(walmart()).findByText("Paper towels")).toBeVisible()

    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark as Cleared" }))
    await expect(await within(walmart()).findByRole("button", { name: "Cleared" })).toBeVisible()
    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark as Uncleared" }))
    await expect(await within(walmart()).findByRole("button", { name: "Uncleared" })).toBeVisible()
    await rightClick(walmart(), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Duplicate" }))
    await waitFor(() =>
      expect(register.getAllByRole("checkbox", { name: "Select Walmart on 02/06/2026" })).toHaveLength(2)
    )

    await rightClick(element(rowOf(register, "Netflix", "02/11/2026")), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Move to Account" }))
    await userEvent.click(
      within(await canvas.findByRole("menu", { name: "Move to Account" })).getByRole("menuitem", { name: "Visa" })
    )
    await waitFor(() => expect(register.queryByText("Netflix")).toBeNull())

    await rightClick(element(rowOf(register, "Costco", "02/07/2026")), userEvent)
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Delete" }))
    await waitFor(() => expect(register.queryByText("Costco")).toBeNull())

    await rightClick(element(rowOf(register, "Bell Canada", "02/05/2026")), userEvent)
    await canvas.findByRole("menu", { name: "Transaction actions" })
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull())
    await rightClick(element(rowOf(register, "Bell Canada", "02/05/2026")), userEvent)
    await userEvent.click(canvasElement.querySelector("[data-backdrop]") ?? canvasElement)
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull())
  }
}

export const Search: StoryObj = {
  name: "Searching and other accounts",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "search", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    await userEvent.type(canvas.getByRole("searchbox", { name: "Search Main Checking" }), "groceries")
    await waitFor(() => expect(register.queryByText("Netflix")).toBeNull())
    await expect(register.getByText("Loblaws")).toBeVisible()
    await expect(register.getByText("Costco")).toBeVisible()
    await userEvent.clear(canvas.getByRole("searchbox", { name: "Search Main Checking" }))
    await userEvent.type(canvas.getByRole("searchbox", { name: "Search Main Checking" }), "zzz")
    await expect(await register.findByText("No transactions yet.")).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Savings $10,000.00" }))
    await expect(await canvas.findByRole("heading", { name: "Savings" })).toBeVisible()
    await expect(await register.findByText("Starting Balance")).toBeVisible()
    await waitFor(() => expect(register.queryByText("Needs a Category")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    await userEvent.type(await register.findByRole("combobox", { name: "Payee" }), "Interest")
    await expect(register.getByRole("combobox", { name: "Payee" })).toHaveValue("Interest")
    await userEvent.click(register.getByRole("button", { name: "Cancel" }))
    await userEvent.click(canvas.getByRole("button", { name: "All Accounts" }))
    await expect(await canvas.findByRole("heading", { name: "All Accounts" })).toBeVisible()
    await expect(await register.findByText("Air Canada")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "RRSP $0.00" }))
    await expect(await canvas.findByText("No transactions yet.")).toBeVisible()
  }
}

export const ChoosingCategory: StoryObj = {
  name: "Choosing a category",
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "choosing", SampleAccounts.accounts, checking),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const register = await registerOf(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Add Transaction" }))
    await waitFor(() => expect(register.getByRole("combobox", { name: "Payee" })).toHaveFocus())
    const picker = await pickerOf(register, userEvent)
    const field = register.getByRole("combobox", { name: categoryField })
    await waitFor(() => expect(field).toHaveFocus())
    await expect(picker.getByRole("option", { name: /^🛒 Groceries \$/ })).toBeVisible()
    await userEvent.type(field, "gro")
    await waitFor(() => expect(picker.queryByRole("option", { name: /^⛽ Gas/ })).toBeNull())
    await userEvent.keyboard("{Enter}")
    await waitFor(() => expect(register.queryByRole("dialog", { name: "Choose category" })).toBeNull())
    await expect(register.getByRole("combobox", { name: categoryField })).toHaveValue("🛒 Groceries")
    await userEvent.keyboard("{ArrowDown}")
    await expect(register.queryByRole("dialog", { name: "Choose category" })).toBeNull()
    const again = await pickerOf(register, userEvent)
    const selected = within(again.getByRole("group", { name: "Selected" }))
    await expect(selected.getByRole("option", { name: /^🛒 Groceries/ })).toHaveAttribute("aria-selected", "true")
    await userEvent.type(register.getByRole("combobox", { name: categoryField }), "zzz")
    await expect(await again.findByText("No category matches.")).toBeVisible()
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}")
    await expect(register.getByRole("dialog", { name: "Choose category" })).toBeVisible()
    await userEvent.keyboard("{Enter}")
    await expect(register.getByRole("combobox", { name: categoryField })).toHaveValue("zzz")
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(register.queryByRole("dialog", { name: "Choose category" })).toBeNull())
    await expect(register.getByRole("row", { name: "Transaction being edited" })).toBeVisible()
    await userEvent.click(register.getByRole("combobox", { name: categoryField }))
    await waitFor(() => expect(register.getByRole("combobox", { name: categoryField })).toHaveValue(""))
    await userEvent.type(register.getByRole("combobox", { name: categoryField }), "coff")
    await userEvent.keyboard("{Tab}")
    await waitFor(() => expect(register.getByRole("combobox", { name: categoryField })).toHaveValue("☕ Coffee"))
    const transfer = await pickerOf(register, userEvent)
    await userEvent.click(transfer.getByRole("option", { name: /^Transfer: Visa/ }))
    await waitFor(() => expect(register.getByRole("combobox", { name: "Payee" })).toHaveValue("Transfer: Visa"))
    await userEvent.click(register.getByRole("combobox", { name: categoryField }))
    await expect(await register.findByRole("dialog", { name: "Choose category" })).toBeVisible()
  }
}

export const ChoosingCategoryPhone: StoryObj = {
  name: "Choosing a category on the phone",
  render: (_args, { globals }: Context) => Programs.phoneLayout(appearanceOf(globals), "choosing", checking),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Add Transaction" }))
    const picker = await pickerOf(canvas, userEvent)
    await userEvent.click(picker.getByRole("button", { name: "Close categories" }))
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Choose category" })).toBeNull())
    await pickCategory(canvas, userEvent, "☕ Coffee")
    await waitFor(() => expect(canvas.getByRole("button", { name: categoryField })).toHaveTextContent("☕ Coffee"))
    await userEvent.click(canvas.getByRole("button", { name: categoryField }))
    await expect(await canvas.findByRole("dialog", { name: "Choose category" })).toBeVisible()
    await userEvent.type(await canvas.findByRole("searchbox", { name: "Search categories" }), "groc")
    await waitFor(() => expect(canvas.queryByRole("option", { name: /^☕ Coffee/ })).toBeNull())
    await userEvent.keyboard("{Enter}")
    await waitFor(() => expect(canvas.getByRole("button", { name: categoryField })).toHaveTextContent("🛒 Groceries"))
    await userEvent.click(canvas.getByRole("button", { name: categoryField }))
    await userEvent.click(await canvas.findByRole("searchbox", { name: "Search categories" }))
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Choose category" })).toBeNull())
  }
}
