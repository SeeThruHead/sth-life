import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const onPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 960

const showAccounts = async (page: Page) => {
  if (onPhone(page)) await page.getByRole("button", { name: "Accounts", exact: true }).click()
}

const accountButton = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name} `) })

When("I add the account {string} with a balance of {string}", async ({ page }, name: string, balance: string) => {
  await showAccounts(page)
  await page.getByRole("button", { name: "Add Account" }).first().click()
  await page.getByLabel("Account name").fill(name)
  await page.getByLabel("Current balance").fill(balance)
  await page.getByRole("dialog").getByRole("button", { name: "Add Account" }).click()
  await expect(accountButton(page, name)).toBeVisible()
})

Then("the account {string} shows {string}", async ({ page }, name: string, balance: string) => {
  await showAccounts(page)
  await expect(accountButton(page, name)).toContainText(balance)

  if (onPhone(page)) await page.getByRole("button", { name: "Budget", exact: true }).click()
})

When("I open the account {string}", async ({ page }, name: string) => {
  await showAccounts(page)
  await accountButton(page, name).click()
})

Then("the register has a cleared {string} of {string}", async ({ page }, payee: string, amount: string) => {
  const row = page.getByRole("row", { name: new RegExp(payee) })
  await expect(row).toContainText(amount)
  await expect(row.getByLabel("Cleared")).toBeVisible()
})

When(
  "I add the {string} account {string} with a balance of {string}",
  async ({ page }, type: string, name: string, balance: string) => {
    await showAccounts(page)
    await page.getByRole("button", { name: "Add Account" }).first().click()
    await page.getByLabel("Account name").fill(name)
    await page.getByRole("combobox", { name: "Account type" }).selectOption({ label: type })
    await page.getByLabel("Current balance").fill(balance)
    await page.getByRole("dialog").getByRole("button", { name: "Add Account" }).click()
    await expect(accountButton(page, name)).toBeVisible()
  }
)

Then("the account {string} is listed under {string}", async ({ page }, name: string, group: string) => {
  await showAccounts(page)
  const heading = page.getByRole("button", { name: new RegExp(`^${group}`, "i") })
  await expect(heading).toBeVisible()
  await expect(heading.locator("xpath=..")).toContainText(name)
})
