import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const onPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 960

const openAccount = async (page: Page, account: string) => {
  if (onPhone(page)) await page.getByRole("button", { name: "Accounts", exact: true }).click()
  await page.getByRole("button", { name: new RegExp(`^${account} `) }).click()
}

const splitLine = (page: Page, index: number) => page.getByLabel(`Split line ${String(index)}`, { exact: true })

When(
  "I start a {string} purchase of {string} on {string} split as {string} for {string} and {string} for {string}",
  async (
    { page },
    payee: string,
    total: string,
    account: string,
    first: string,
    firstCategory: string,
    second: string,
    secondCategory: string
  ) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Add Transaction" }).click()
    const editor = page.getByLabel("Transaction being edited").first()
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await editor.getByRole("textbox", { name: "Outflow" }).fill(total)
    await editor.getByRole("combobox", { name: "Category" }).selectOption({ label: "Split" })
    await splitLine(page, 1).getByRole("combobox", { name: "Category" }).selectOption({ label: firstCategory })
    await splitLine(page, 1).getByRole("textbox", { name: "Outflow" }).fill(first)
    await splitLine(page, 2).getByRole("combobox", { name: "Category" }).selectOption({ label: secondCategory })
    await splitLine(page, 2).getByRole("textbox", { name: "Outflow" }).fill(second)
  }
)

When("I change the split line for {string} to {string}", async ({ page }, category: string, amount: string) => {
  const line = page
    .getByLabel(/^Split line \d+$/)
    .filter({ has: page.locator("option:checked", { hasText: category }) })
  await line.getByRole("textbox", { name: "Outflow" }).fill(amount)
})

const splitPage = (page: Page) => page.getByRole("dialog", { name: "Split Transaction" })

const splitAccepted = async (page: Page): Promise<boolean> => {
  if ((await splitPage(page).count()) === 0) return true
  await splitPage(page).getByRole("button", { name: "Done" }).click()
  const refused = splitPage(page).getByRole("alert")
  await expect(refused.or(page.getByRole("button", { name: "Edit split" }))).toBeVisible()

  return (await refused.count()) === 0
}

When("I try to save it", async ({ page }) => {
  if (!(await splitAccepted(page))) return
  await page.getByRole("button", { name: "Save", exact: true }).click()
})

const payeeRow = (page: Page, payee: string) =>
  page.getByRole("row", { name: new RegExp(payee) }).and(page.locator("[data-transaction]"))

const lineFor = (page: Page, category: string) =>
  page.getByLabel(/^Split line \d+$/).filter({ has: page.locator("option:checked", { hasText: category }) })

When(
  "I change the {string} split to {string} for {string} and {string} for {string}",
  async ({ page }, payee: string, first: string, firstCategory: string, second: string, secondCategory: string) => {
    const editor = page.getByLabel("Transaction being edited").first()
    await expect(page.getByLabel("Transaction being edited")).toHaveCount(0)
    await expect(async () => {
      if ((await editor.count()) === 0) await payeeRow(page, payee).click({ timeout: 2000 })
      await expect(editor).toBeVisible({ timeout: 1000 })
    }).toPass({ timeout: 15000 })
    if (onPhone(page)) await page.getByRole("button", { name: "Edit split" }).click()
    await lineFor(page, firstCategory).getByRole("textbox", { name: "Outflow" }).fill(first)
    await lineFor(page, secondCategory).getByRole("textbox", { name: "Outflow" }).fill(second)
    if (onPhone(page)) await splitPage(page).getByRole("button", { name: "Done" }).click()
    await expect(splitPage(page)).toHaveCount(0)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByLabel("Transaction being edited")).toHaveCount(0)
  }
)

Then(
  "the {string} row on {string} shows {string} for {string} and {string} for {string}",
  async (
    { page },
    payee: string,
    account: string,
    first: string,
    firstCategory: string,
    second: string,
    secondCategory: string
  ) => {
    if ((await payeeRow(page, payee).count()) === 0) await openAccount(page, account)
    const shares = onPhone(page)
      ? page
          .locator("[data-transaction]")
          .filter({ hasText: payee })
          .getByLabel(/^Split: /)
      : page.getByRole("row", { name: /^Split: / })
    await expect(shares).toHaveCount(2)
    await expect(shares.nth(0)).toContainText(firstCategory)
    await expect(shares.nth(0)).toContainText(first)
    await expect(shares.nth(1)).toContainText(secondCategory)
    await expect(shares.nth(1)).toContainText(second)
  }
)

const toggleSplit = async (page: Page, payee: string) => {
  if (onPhone(page)) return
  await payeeRow(page, payee)
    .getByRole("button", { name: /^(Hide|Show) the split lines$/ })
    .click()
}

When("I hide the lines of the {string} split", async ({ page }, payee: string) => {
  await toggleSplit(page, payee)
})

When("I show the lines of the {string} split", async ({ page }, payee: string) => {
  await toggleSplit(page, payee)
})

Then("the {string} split's lines are hidden", async ({ page }, payee: string) => {
  if (onPhone(page)) return
  await expect(page.getByRole("row", { name: /^Split: / })).toHaveCount(0)
  await expect(payeeRow(page, payee).getByRole("button", { name: "Show the split lines" })).toBeVisible()
})

Then(
  "the {string} split's lines read {string} and {string}",
  async ({ page }, _payee: string, first: string, second: string) => {
    const shares = onPhone(page)
      ? page.locator("[data-transaction]").getByLabel(/^Split: /)
      : page.getByRole("row", { name: /^Split: / })
    await expect(shares.nth(0)).toContainText(onPhone(page) ? (first.split(": ")[1] ?? first) : first)
    await expect(shares.nth(1)).toContainText(onPhone(page) ? (second.split(": ")[1] ?? second) : second)
  }
)
