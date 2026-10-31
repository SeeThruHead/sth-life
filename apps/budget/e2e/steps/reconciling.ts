import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When } = createBdd(test)

const onPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 960

const openAccount = async (page: Page, account: string) => {
  if (onPhone(page)) await page.getByRole("button", { name: "Accounts", exact: true }).click()
  await page.getByRole("button", { name: new RegExp(`^${account} `) }).click()
}

const panel = (page: Page) => page.getByRole("dialog", { name: "Reconcile" })

When(
  "I reconcile {string} confirming its cleared balance of {string}",
  async ({ page }, account: string, cleared: string) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Reconcile" }).click()
    await expect(panel(page)).toContainText(`Is your cleared balance ${cleared}?`)
    await panel(page).getByRole("button", { name: "Yes" }).click()
    await expect(panel(page)).toHaveCount(0)
  }
)

When(
  "I reconcile {string} at a bank balance of {string} with an adjustment of {string}",
  async ({ page }, account: string, balance: string, adjustment: string) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Reconcile" }).click()
    await panel(page).getByRole("button", { name: "No" }).click()
    await panel(page).getByRole("textbox", { name: "Current balance" }).fill(balance)
    await expect(panel(page)).toContainText(adjustment)
    await panel(page).getByRole("button", { name: "Create Adjustment & Finish" }).click()
    await expect(panel(page)).toHaveCount(0)
  }
)

When("I press the lock on {string}", async ({ page }, payee: string) => {
  await page
    .getByRole("row", { name: new RegExp(payee) })
    .and(page.locator("[data-transaction]"))
    .getByRole("button", { name: "Reconciled" })
    .click()
})
