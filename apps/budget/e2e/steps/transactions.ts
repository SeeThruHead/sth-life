import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import { pickCategory } from "../support/picker.ts"

const { When, Then } = createBdd(test)

const onPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 960

const openAccount = async (page: Page, account: string) => {
  if (onPhone(page)) await page.getByRole("button", { name: "Accounts", exact: true }).click()
  await page.getByRole("button", { name: new RegExp(`^${account} `) }).click()
}

When(
  "I record {string} spending {string} in {string} with the memo {string} on {string}",
  async ({ page }, payee: string, amount: string, category: string, memo: string, account: string) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Add Transaction" }).click()
    const editor = page.getByLabel("Transaction being edited")
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await pickCategory(editor, category)
    await editor.getByRole("textbox", { name: "Memo" }).fill(memo)
    await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByRole("row", { name: new RegExp(payee) })).toBeVisible()
  }
)

When(
  "I quickly enter {string} spending {string} in {string}",
  async ({ page }, payee: string, amount: string, category: string) => {
    await page.getByRole("button", { name: "New transaction" }).click()
    await page.getByRole("searchbox", { name: "Who did you pay?" }).fill(payee)
    await page.getByRole("searchbox", { name: "Who did you pay?" }).press("Enter")
    const form = page.getByRole("dialog", { name: `New transaction for ${payee}` })
    await form.getByRole("textbox", { name: "Amount" }).fill(amount)
    await pickCategory(form, category)
    await form.getByRole("button", { name: "Save", exact: true }).click()
    await expect(form).toHaveCount(0)
  }
)

const registerHas = async (
  page: Page,
  shown: { readonly payee: string; readonly amount: string; readonly category: string; readonly memo: string },
  cleared: "Cleared" | "Uncleared"
) => {
  const row = page.getByRole("row", { name: new RegExp(shown.payee) }).and(page.locator("[data-transaction]"))
  await expect(row).toContainText(shown.amount)
  await expect(row).toContainText(shown.category)

  if (!onPhone(page)) await expect(row).toContainText(shown.memo)
  await expect(row.getByLabel(cleared, { exact: true })).toBeVisible()
}

Then(
  "the register has an uncleared {string} of {string} in {string} with the memo {string}",
  async ({ page }, payee: string, amount: string, category: string, memo: string) =>
    registerHas(page, { payee, amount, category, memo }, "Uncleared")
)

Then(
  "the register has a cleared {string} of {string} in {string} with the memo {string}",
  async ({ page }, payee: string, amount: string, category: string, memo: string) =>
    registerHas(page, { payee, amount, category, memo }, "Cleared")
)

const openEditor = async (page: Page, payee: string) => {
  const editor = page.getByLabel("Transaction being edited").first()
  const row = page.getByRole("row", { name: new RegExp(payee) }).and(page.locator("[data-transaction]"))
  await expect(page.getByLabel("Transaction being edited")).toHaveCount(0)
  await expect(async () => {
    if ((await editor.count()) === 0) await row.click({ timeout: 2000 })
    await expect(editor).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
}

const nextMonthStart = (shown: string): string => {
  const [month = "1", , year = "2000"] = shown.split("/")

  const next =
    Number(month) === 12 ? { year: Number(year) + 1, month: 1 } : { year: Number(year), month: Number(month) + 1 }

  return `${String(next.year)}-${String(next.month).padStart(2, "0")}-01`
}

When(
  "I edit {string} to {string} spending {string} in {string} with the memo {string}",
  async ({ page }, from: string, payee: string, amount: string, category: string, memo: string) => {
    await openEditor(page, from)
    const editor = page.getByLabel("Transaction being edited")
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await pickCategory(editor, category)
    await editor.getByRole("textbox", { name: "Memo" }).fill(memo)
    await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByRole("row", { name: new RegExp(payee) })).toBeVisible()
  }
)

When("I move {string} to the first day of next month", async ({ page }, payee: string) => {
  const shown =
    (await page.getByRole("row", { name: new RegExp(payee) }).innerText()).match(/\d{2}\/\d{2}\/\d{4}/)?.[0] ?? ""

  await openEditor(page, payee)
  await page.getByLabel("Transaction being edited").getByLabel("Date").fill(nextMonthStart(shown))
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByLabel("Transaction being edited")).toHaveCount(0)
})

When("I go to the next month", async ({ page }) => {
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
  await page.getByRole("button", { name: "Next month" }).click()
})

When(
  "I record {string} income {string} to {string} on {string}",
  async ({ page }, payee: string, amount: string, category: string, account: string) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Add Transaction" }).click()
    const editor = page.getByLabel("Transaction being edited")
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await pickCategory(editor, category)
    await editor.getByRole("textbox", { name: "Inflow" }).fill(amount)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByRole("row", { name: new RegExp(payee) })).toBeVisible()
  }
)

When("I delete {string}", async ({ page }, payee: string) => {
  await openEditor(page, payee)
  await page.getByRole("button", { name: "Delete", exact: true }).click()
})

Then("the register has no {string}", async ({ page }, payee: string) => {
  await expect(page.getByRole("row", { name: new RegExp(payee) })).toHaveCount(0)
})

const rowOf = (page: Page, payee: string) => page.getByRole("row", { name: new RegExp(payee) })

When("I mark {string} cleared", async ({ page }, payee: string) => {
  await rowOf(page, payee).getByRole("button", { name: "Uncleared" }).click()
})

When("I mark {string} uncleared", async ({ page }, payee: string) => {
  await rowOf(page, payee).getByRole("button", { name: "Cleared" }).click()
})

Then("{string} is {string}", async ({ page }, payee: string, state: string) => {
  await expect(rowOf(page, payee).getByRole("button", { name: state, exact: true })).toBeVisible()
})

Then(
  "the account shows {string} cleared and {string} uncleared",
  async ({ page }, cleared: string, uncleared: string) => {
    await expect(
      page
        .getByText(`${cleared}Cleared`)
        .or(page.getByText(cleared, { exact: true }))
        .first()
    ).toBeVisible()
    await expect(page.getByText(uncleared, { exact: true }).first()).toBeVisible()
  }
)

When("I flag {string} {string}", async ({ page }, payee: string, flag: string) => {
  await openEditor(page, payee)
  await page.getByRole("combobox", { name: "Flag" }).selectOption({ label: flag })
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByLabel("Transaction being edited")).toHaveCount(0)
})

Then("{string} has a {string} flag", async ({ page }, payee: string, flag: string) => {
  await expect(rowOf(page, payee).getByRole("img", { name: `${flag} flag` })).toBeVisible()
})

Then("{string} has no flag", async ({ page }, payee: string) => {
  await expect(rowOf(page, payee).getByRole("img", { name: /flag$/ })).toHaveCount(0)
})

const transfer = async (page: Page, amount: string, from: string, to: string, category: string | null) => {
  await openAccount(page, from)
  await page.getByRole("button", { name: "Add Transaction" }).click()
  const editor = page.getByLabel("Transaction being edited").first()
  await editor.getByRole("combobox", { name: "Payee" }).fill(`Transfer: ${to}`)

  if (category !== null) await pickCategory(editor, category)
  await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByRole("row", { name: new RegExp(`Transfer: ${to}`) })).toBeVisible()
}

When("I transfer {string} from {string} to {string}", async ({ page }, amount: string, from: string, to: string) => {
  await transfer(page, amount, from, to, null)
})

When(
  "I transfer {string} from {string} to {string} for {string}",
  async ({ page }, amount: string, from: string, to: string, category: string) => {
    await transfer(page, amount, from, to, category)
  }
)
