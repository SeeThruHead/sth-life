import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const report = (page: Page, name: string) => page.getByRole("region", { name })

When("I open the {string} report", async ({ page }, name: string) => {
  await page.getByRole("button", { name: "Reports", exact: true }).first().click()
  await expect(report(page, name)).toBeVisible()
})

Then("the balance for {string} is {string}", async ({ page }, month: string, total: string) => {
  await expect(report(page, "Balance over time")).toContainText(`Balance, ${month}${total}`)
})

Then(
  "the balances for {string} read {string} and {string}",
  async ({ page }, month: string, first: string, second: string) => {
    const legend = page.getByRole("list", { name: `Balances, ${month}` })
    await expect(legend).toContainText(first)
    await expect(legend).toContainText(second)
  }
)

When("I hide {string} in the balance report", async ({ page }, account: string) => {
  await report(page, "Balance over time")
    .getByRole("group", { name: "Accounts" })
    .getByRole("button", { name: account })
    .click()
})
