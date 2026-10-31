import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const onBudget = async (page: Page) => {
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
}

const panel = (page: Page) => page.getByRole("dialog", { name: "Cover overspending" })

const chooseSource = async (page: Page, from: string) => {
  const picker = panel(page).getByRole("combobox", { name: "Cover from" })
  await expect(picker.locator("option").first()).toBeAttached()
  const texts = await picker.locator("option").allTextContents()
  await picker.selectOption({ index: texts.findIndex((text) => text === from || text.startsWith(`${from} `)) })
}

const coverFrom = async (page: Page, from: string) => {
  await chooseSource(page, from)
  await panel(page)
    .getByRole("button", { name: /^Cover \$/ })
    .click()
}

Then("the budget says {string}", async ({ page }, text: string) => {
  await onBudget(page)
  await expect(page.getByRole("group", { name: "Show categories" })).toContainText(text)
})

When("I cover all the overspending from {string}", async ({ page }, from: string) => {
  await onBudget(page)
  await page.getByRole("button", { name: "Cover all overspending" }).click()
  await coverFrom(page, from)
  await expect(panel(page)).toHaveCount(0)
})

When("I cover what I can of all the overspending from {string}", async ({ page }, from: string) => {
  await onBudget(page)
  await page.getByRole("button", { name: "Cover all overspending" }).click()
  await coverFrom(page, from)
})

Then("the cover panel says {string} is left to cover", async ({ page }, amount: string) => {
  await expect(panel(page).getByRole("status")).toHaveText(`Left to cover${amount}`)
})

When("I cover the rest from {string}", async ({ page }, from: string) => {
  await coverFrom(page, from)
  await expect(panel(page)).toHaveCount(0)
})

Then("nothing is overspent", async ({ page }) => {
  await onBudget(page)
  await expect(page.getByRole("button", { name: "Cover all overspending" })).toHaveCount(0)
})

const inspector = (page: Page) => page.getByLabel("Inspector").first()

When("I open {string} in the inspector", async ({ page }, name: string) => {
  await onBudget(page)
  const row = page.getByRole("table", { name: "Budget" }).getByRole("row", { name: new RegExp(`Rename ${name}`) })
  const box = await row.boundingBox()
  await row.click({ position: { x: 6, y: (box?.height ?? 40) - 6 } })
  await expect(inspector(page)).toContainText(name)
})

Then("the inspector warns {string}", async ({ page }, text: string) => {
  await expect(inspector(page).getByRole("alert")).toContainText(text)
})

When("I cover it from the inspector from {string}", async ({ page }, from: string) => {
  await inspector(page).getByRole("button", { name: "Cover", exact: true }).click()
  await coverFrom(page, from)
})
