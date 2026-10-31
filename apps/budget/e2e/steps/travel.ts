import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const onPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 960

const sandboxDay = (page: Page) => page.getByText(/^It's .+ in this sandbox$/)

const dayIn = (label: string): string => label.replace(/^It's /, "").replace(/ in this sandbox$/, "")

When("I travel {string} forward", async ({ page }, choice: string) => {
  const before = dayIn(await sandboxDay(page).innerText())
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: choice }).click()])
  const banner = page.getByRole("status").filter({ hasText: "Time travel" })
  await expect(banner).toBeVisible()
  await expect(banner).not.toContainText(before)
})

Then("the time travel banner shows the day I travelled to", async ({ page }) => {
  await page.goto("/")
  const banner = page.getByRole("status").filter({ hasText: "Time travel" })
  await expect(banner).toHaveAccessibleName(/^Time travel: it's \w+day, \w+ \d+, \d{4}$/)
})

Then(
  "the register on {string} comes to show the entered {string}",
  async ({ page }, account: string, payee: string) => {
    const entered = page.getByRole("row", { name: new RegExp(payee) }).and(page.locator("[data-transaction]"))
    const shown = async () => {
      await page.reload()
      if (onPhone(page)) await page.getByRole("button", { name: "Accounts", exact: true }).click()
      await page.getByRole("button", { name: new RegExp(`^${account} `) }).click()

      return entered.waitFor({ timeout: 4_000 }).then(
        () => true,
        () => false
      )
    }
    await expect.poll(shown, { timeout: 40_000, intervals: [1_000] }).toBe(true)
  }
)
