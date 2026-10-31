import { expect } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When } = createBdd(test)

When("I auto-assign {string}", async ({ page }, choice: string) => {
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
  await page.getByRole("button", { name: "Assign", exact: true }).click()
  const option = page.getByRole("dialog", { name: "Assign" }).getByRole("button", { name: new RegExp(`^${choice} `) })
  await expect(option).toBeEnabled()
  await option.click()
  await expect(option).toHaveCount(0)
})
