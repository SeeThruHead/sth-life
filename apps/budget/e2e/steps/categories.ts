import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const onBudget = async (page: Page) => {
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
}

When("I add the category group {string}", async ({ page }, name: string) => {
  await onBudget(page)
  await page.getByRole("button", { name: "Category Group" }).click()
  await page.getByRole("textbox", { name: "New category group name" }).fill(name)
  await page.getByRole("button", { name: "Save" }).click()
  await expect(
    page
      .getByRole("rowgroup", { name })
      .or(page.getByText(name, { exact: true }))
      .first()
  ).toBeVisible()
})

When("I add the category {string} to {string}", async ({ page }, name: string, group: string) => {
  await onBudget(page)
  await page.getByRole("button", { name: `Add category to ${group}` }).click()
  await page.getByRole("textbox", { name: "New category name" }).fill(name)
  await page.getByRole("button", { name: "Save" }).click()
})

When("I assign {string} to {string}", async ({ page }, amount: string, name: string) => {
  await onBudget(page)
  await page.getByRole("button", { name: new RegExp(`^Assigned to ${name}: `) }).click()
  await page.getByRole("textbox", { name: `Assigned to ${name}` }).fill(amount)
  await page.getByRole("textbox", { name: `Assigned to ${name}` }).press("Enter")
})

Then(
  "{string} in {string} has {string} assigned, {string} activity and {string} available",
  async ({ page }, name: string, group: string, assigned: string, activity: string, available: string) => {
    await onBudget(page)
    const table = page.getByRole("table", { name: "Budget" })
    await expect(table.getByLabel(group, { exact: true })).toContainText(name)
    await expect(table.getByLabel(`Assigned to ${name}: ${assigned}`)).toBeVisible()
    if ((page.viewportSize()?.width ?? 0) >= 960)
      await expect(table.getByLabel(`Activity in ${name}: ${activity}`)).toBeVisible()
    await expect(table.getByLabel(`Available in ${name}: ${available}`)).toBeVisible()
  }
)

const budgetTable = (page: Page) => page.getByRole("table", { name: "Budget" })

When("I rename the category {string} to {string}", async ({ page }, name: string, renamed: string) => {
  await onBudget(page)
  await budgetTable(page)
    .getByRole("button", { name: `Rename ${name}` })
    .click()
  await page.getByRole("textbox", { name: "Category name" }).fill(renamed)
  await page.getByRole("textbox", { name: "Category name" }).press("Enter")
  await expect(budgetTable(page).getByRole("button", { name: `Rename ${renamed}` })).toBeVisible()
})

When("I hide the category {string}", async ({ page }, name: string) => {
  await onBudget(page)
  await budgetTable(page)
    .getByRole("button", { name: `Rename ${name}` })
    .click()
  await page.getByRole("button", { name: `Hide ${name}` }).click()
})

Then("the budget has no {string}", async ({ page }, name: string) => {
  await onBudget(page)
  await expect(budgetTable(page).getByRole("button", { name: `Rename ${name}` })).toHaveCount(0)
})

const hiddenList = async (page: Page) => {
  await onBudget(page)
  const toggle = page.getByRole("button", { name: /^Hidden categories/ })
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click()

  return page.getByRole("region", { name: "Hidden categories" })
}

Then("{string} is among the hidden categories", async ({ page }, name: string) => {
  await expect((await hiddenList(page)).getByText(name, { exact: true })).toBeVisible()
})

When("I show the hidden category {string}", async ({ page }, name: string) => {
  await (await hiddenList(page)).getByRole("button", { name: `Show ${name}` }).click()
})

Then("{string} is overspent", async ({ page }, name: string) => {
  await onBudget(page)
  await expect(page.getByRole("button", { name: "1 Overspent" })).toBeVisible()
  await expect(budgetTable(page).getByLabel(new RegExp(`^Available in ${name}: -`))).toBeVisible()
})

When("I cover {string} from {string}", async ({ page }, name: string, from: string) => {
  await onBudget(page)
  await budgetTable(page)
    .getByRole("button", { name: new RegExp(`^Available in ${name}: `) })
    .click()
  const popover = page.getByRole("dialog", { name: `Move money for ${name}` })
  const picker = popover.getByRole("combobox", { name: "From" })
  await expect(picker.locator("option").nth(1)).toBeAttached()
  const texts = await picker.locator("option").allTextContents()
  await picker.selectOption({ index: texts.findIndex((text) => text === from || text.startsWith(`${from} `)) })
  await popover.getByRole("button", { name: "Move", exact: true }).click()
  await expect(popover).toHaveCount(0)
})

When("I move {string} from {string} to {string}", async ({ page }, amount: string, from: string, to: string) => {
  await onBudget(page)
  await budgetTable(page)
    .getByRole("button", { name: new RegExp(`^Available in ${from}: `) })
    .click()
  const popover = page.getByRole("dialog", { name: `Move money for ${from}` })
  await popover.getByRole("textbox", { name: "Amount to move" }).fill(amount)
  const picker = popover.getByRole("combobox", { name: "To" })
  await expect(picker.locator("option").nth(1)).toBeAttached()
  const texts = await picker.locator("option").allTextContents()
  await picker.selectOption({ index: texts.findIndex((text) => text === to || text.startsWith(`${to} `)) })
  await popover.getByRole("button", { name: "Move", exact: true }).click()
  await expect(popover).toHaveCount(0)
})
