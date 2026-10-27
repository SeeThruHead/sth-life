import { expect } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

When("I turn {string} on", async ({ page }, label: string) => {
  const toggle = page.getByRole("switch", { name: label })
  await expect(toggle).toHaveAttribute("aria-checked", "false")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-checked", "true")
})

When("I turn {string} off", async ({ page }, label: string) => {
  const toggle = page.getByRole("switch", { name: label })
  await expect(toggle).toHaveAttribute("aria-checked", "true")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-checked", "false")
})

When("I reload the page", async ({ page }) => {
  await page.reload()
  await expect(page.getByRole("button", { name: "Settings", exact: true }).first()).toBeVisible()
})

Then("{string} is on", async ({ page }, label: string) => {
  await expect(page.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "true")
})

Then("{string} is off", async ({ page }, label: string) => {
  await expect(page.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "false")
})
