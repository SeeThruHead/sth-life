import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const pressed = (page: Page, keys: ReadonlyArray<string>) =>
  keys.reduce<Promise<void>>((previous, key) => previous.then(() => page.keyboard.press(key)), Promise.resolve())

When("I press the keys {string}", async ({ page }, keys: string) => {
  await page.locator("body").click({ position: { x: 1, y: 1 } })
  await pressed(page, keys.split(" "))
})

When("I change the keys for {string} to {string}", async ({ page }, command: string, keys: string) => {
  await page.getByRole("button", { name: `Change keys for ${command}` }).click()
  await page.getByRole("textbox", { name: `Keys for ${command}` }).fill(keys)
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("textbox", { name: `Keys for ${command}` })).toHaveCount(0)
})

Then("a new transaction is being entered", async ({ page }) => {
  await expect(page.getByRole("row", { name: "Transaction being edited" })).toBeVisible()
})

Then("a transaction is open for editing", async ({ page }) => {
  await expect(page.getByRole("row", { name: "Transaction being edited" })).toBeVisible()
})

When("I type {string} and press Enter", async ({ page }, text: string) => {
  await page.getByRole("combobox", { name: "Search commands and places" }).fill(text)
  await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog", { name: "Command palette" })).toHaveCount(0)
})

When("I type {string}, then {string}", async ({ page }, text: string, keys: string) => {
  await page.keyboard.type(text)
  await pressed(page, keys.split(" "))
})

Then("the cursor is in {string}", async ({ page }, field: string) => {
  await expect(page.getByRole("combobox", { name: field })).toBeFocused()
})
