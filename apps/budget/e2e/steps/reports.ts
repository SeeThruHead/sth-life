import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const report = (page: Page, name: string) => page.getByRole("region", { name }).or(page.getByRole("table", { name }))

const shortNames: Readonly<Record<string, string>> = {
  "Balance over time": "Balances",
  "Net worth": "Net worth",
  "Spending by category": "Spending",
  "Income vs expense": "Income"
}

When("I open the {string} report", async ({ page }, name: string) => {
  await page.getByRole("button", { name: "Reports", exact: true }).first().click()
  await page
    .getByRole("group", { name: "Report" })
    .getByRole("button", { name: shortNames[name] ?? name, exact: true })
    .click()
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

const spending = (page: Page) => report(page, "Spending by category")

Then("the spending report says {string} spent {string}", async ({ page }, title: string, total: string) => {
  await expect(spending(page).getByRole("heading", { name: title })).toBeVisible()
  await expect(spending(page)).toContainText(`Total spent${total}`)
})

Then(
  "the spending report lists {string} at {string} and {string}",
  async ({ page }, name: string, amount: string, share: string) => {
    const row = spending(page).getByRole("listitem").filter({ hasText: name })
    await expect(row).toContainText(amount)
    await expect(row).toContainText(share)
  }
)

When("I open {string} in the spending report", async ({ page }, name: string) => {
  await spending(page).getByRole("listitem").filter({ hasText: name }).getByRole("button").first().click()
})

Then("the net worth for {string} is {string}", async ({ page }, month: string, net: string) => {
  await expect(report(page, "Net worth")).toContainText(`Net worth, ${month}${net}`)
})

Then(
  "the net worth report shows assets of {string} and debts of {string}",
  async ({ page }, assets: string, debts: string) => {
    await expect(report(page, "Net worth")).toContainText(`Assets${assets}`)
    await expect(report(page, "Net worth")).toContainText(`Debts${debts}`)
  }
)

const table = (page: Page) => page.getByRole("table", { name: "Income vs expense" })

Then("the income vs expense row {string} totals {string}", async ({ page }, name: string, total: string) => {
  await expect(
    table(page)
      .getByRole("row", { name: new RegExp(`^${name} `) })
      .last()
  ).toContainText(total)
})

Then("the income vs expense report has no row {string}", async ({ page }, name: string) => {
  await expect(table(page).getByRole("row", { name: new RegExp(`^${name} `) })).toHaveCount(0)
})
