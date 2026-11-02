import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const switcher = (page: Page) => page.getByRole("button", { name: /Personal Budget$/ })

const openSwitcher = async (page: Page) => {
  if (!(await switcher(page).isVisible()))
    await page.getByRole("button", { name: "Accounts", exact: true }).first().click()
  await switcher(page).click()
}

const showSwitcher = async (page: Page) => {
  if (!(await switcher(page).isVisible()))
    await page.getByRole("button", { name: "Accounts", exact: true }).first().click()
}

When("I add a new budget", async ({ page }) => {
  await openSwitcher(page)
  await page.getByRole("menuitem", { name: "New budget" }).click()
  await expect(page.getByRole("menu", { name: "Budgets" })).toHaveCount(0)
})

When("I switch to the budget {string}", async ({ page }, name: string) => {
  await openSwitcher(page)
  await page.getByRole("menuitemradio", { name }).click()
  await expect(page.getByRole("menu", { name: "Budgets" })).toHaveCount(0)
})

Then("the open budget is {string}", async ({ page }, name: string) => {
  await showSwitcher(page)
  await expect(switcher(page)).toHaveAccessibleName(`${name} Personal Budget`, { timeout: 15_000 })
})

When("I make a fresh start named {string}", async ({ page }, name: string) => {
  await page.getByLabel("New budget's name").fill(name)
  await page.getByRole("button", { name: "Fresh start" }).click()
})

When("I rename the budget to {string}", async ({ page }, name: string) => {
  await page.getByLabel("Budget name").fill(name)
  await page.getByRole("button", { name: "Rename" }).click()
})

When("I delete the budget", async ({ page }) => {
  await page.getByRole("button", { name: "Delete", exact: true }).click()
  await page.getByRole("button", { name: "Delete", exact: true }).click()
})

Then("I never see the start page", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Start your budget" })).toHaveCount(0)
})
