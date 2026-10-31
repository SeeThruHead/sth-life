import { expect } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

When("I add the category group {string}", async ({ page }, name: string) => {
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
  await page.getByRole("button", { name: `Add category to ${group}` }).click()
  await page.getByRole("textbox", { name: "New category name" }).fill(name)
  await page.getByRole("button", { name: "Save" }).click()
})

Then(
  "{string} in {string} has {string} assigned, {string} activity and {string} available",
  async ({ page }, name: string, group: string, assigned: string, activity: string, available: string) => {
    const table = page.getByRole("table", { name: "Budget" })
    await expect(table.getByLabel(group, { exact: true })).toContainText(name)
    await expect(table.getByLabel(`Assigned to ${name}: ${assigned}`)).toBeVisible()
    if ((page.viewportSize()?.width ?? 0) >= 960)
      await expect(table.getByLabel(`Activity in ${name}: ${activity}`)).toBeVisible()
    await expect(table.getByLabel(`Available in ${name}: ${available}`)).toBeVisible()
  }
)
