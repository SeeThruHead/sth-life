import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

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
    await editor.getByRole("combobox", { name: "Category" }).selectOption({ label: category })
    await editor.getByRole("textbox", { name: "Memo" }).fill(memo)
    await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByRole("row", { name: new RegExp(payee) })).toBeVisible()
  }
)

Then(
  "the register has an uncleared {string} of {string} in {string} with the memo {string}",
  async ({ page }, payee: string, amount: string, category: string, memo: string) => {
    const row = page.getByRole("row", { name: new RegExp(payee) })
    await expect(row).toContainText(amount)
    await expect(row).toContainText(category)
    if (!onPhone(page)) await expect(row).toContainText(memo)
    await expect(row.getByLabel("Uncleared")).toBeVisible()
  }
)
