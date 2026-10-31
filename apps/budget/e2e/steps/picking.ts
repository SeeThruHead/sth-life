import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import { openPicker } from "../support/picker.ts"

const { When, Then } = createBdd(test)

const editor = (page: Page) => page.getByLabel("Transaction being edited")

const picker = (page: Page) => page.getByRole("dialog", { name: "Choose category" })

const searchBox = (page: Page) =>
  picker(page)
    .getByRole("searchbox", { name: "Search categories" })
    .or(editor(page).getByRole("combobox", { name: /^Category(:|$)/ }))

When("I open the category picker for a new transaction on {string}", async ({ page }, account: string) => {
  if ((page.viewportSize()?.width ?? 0) < 960) await page.getByRole("button", { name: "Accounts", exact: true }).click()
  await page.getByRole("button", { name: new RegExp(`^${account} `) }).click()
  await page.getByRole("button", { name: "Add Transaction" }).click()
  await openPicker(editor(page))
})

Then("the picker shows {string} with {string} available", async ({ page }, name: string, amount: string) => {
  await expect(picker(page).getByRole("option", { name: `${name} ${amount}` })).toBeVisible()
})

When("I search the categories for {string}", async ({ page }, text: string) => {
  await searchBox(page).first().fill(text)
})

Then("the picker doesn't show {string}", async ({ page }, name: string) => {
  await expect(picker(page).getByRole("option", { name: new RegExp(`^${name} `) })).toHaveCount(0)
})

When("I press Enter in the picker", async ({ page }) => {
  await searchBox(page).press("Enter")
  await expect(picker(page)).toHaveCount(0)
})

Then("the transaction's category is {string}", async ({ page }, name: string) => {
  await expect(
    editor(page)
      .getByLabel(/^Category(:|$)/)
      .first()
  ).toHaveAttribute("aria-label", `Category: ${name}`)
})

Then("the picker offers {string} and {string}", async ({ page }, first: string, second: string) => {
  await expect(picker(page).getByRole("option", { name: first, exact: true })).toBeVisible()
  await expect(picker(page).getByRole("option", { name: second, exact: true })).toBeVisible()
})

When("I choose {string} in the picker", async ({ page }, name: string) => {
  await picker(page).getByRole("option", { name, exact: true }).click()
  await expect(picker(page)).toHaveCount(0)
})

Then("the transaction's payee is {string}", async ({ page }, payee: string) => {
  await expect(editor(page).getByRole("combobox", { name: "Payee" })).toHaveValue(payee)
})
