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

const pressOnAccount = async (page: Page, name: string, action: string) => {
  await showAccounts(page)
  await accountButton(page, name).click()
  await page.getByRole("button", { name: action, exact: true }).click()
}

When("I close the account {string}", async ({ page }, name: string) => {
  await pressOnAccount(page, name, "Close Account")
  await expect(page.getByRole("button", { name: "Reopen Account", exact: true })).toBeVisible()
})

When("I try to close the account {string}", async ({ page }, name: string) => {
  await pressOnAccount(page, name, "Close Account")
})

When("I reopen the account {string}", async ({ page }, name: string) => {
  await pressOnAccount(page, name, "Reopen Account")
  await expect(page.getByRole("button", { name: "Close Account", exact: true })).toBeVisible()
})

Then("the account page says {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("alert")).toHaveText(text)
})

Then("the account {string} is not listed under {string}", async ({ page }, name: string, group: string) => {
  await showAccounts(page)
  const heading = page.getByRole("button", { name: new RegExp(`^${group}`, "i") })
  await expect(heading.locator("xpath=..")).not.toContainText(name)
})

Then("the closed account takes no new transactions", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Add Transaction" })).toHaveCount(0)
})
