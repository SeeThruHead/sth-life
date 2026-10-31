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

const shownDay = (day: string): string => `${day.slice(5, 7)}/${day.slice(8, 10)}/${day.slice(0, 4)}`

const pad = (value: number): string => String(value).padStart(2, "0")

const daysIn = (year: number, month: number): number => {
  if (month !== 2) return [4, 6, 9, 11].includes(month) ? 30 : 31

  return year % 4 === 0 ? 29 : 28
}

const partsOf = (day: string) => {
  const [year = 2000, month = 1, date = 1] = day.split("-").map(Number)

  return { year, month, date }
}

const tomorrowOf = (day: string): string => {
  const { year, month, date } = partsOf(day)
  if (date < daysIn(year, month)) return `${String(year)}-${pad(month)}-${pad(date + 1)}`

  return month === 12 ? `${String(year + 1)}-01-01` : `${String(year)}-${pad(month + 1)}-01`
}

const monthsAfter = (day: string, months: number): string => {
  const { year, month, date } = partsOf(day)
  const index = month - 1 + months
  const shiftedYear = year + Math.floor(index / 12)
  const shiftedMonth = (index % 12) + 1

  return `${String(shiftedYear)}-${pad(shiftedMonth)}-${pad(Math.min(date, daysIn(shiftedYear, shiftedMonth)))}`
}

const todayOf = async (page: Page): Promise<string> => {
  await page.getByRole("button", { name: "Add Transaction" }).click()
  const today = await page.getByLabel("Transaction being edited").first().getByLabel("Date").inputValue()
  await page.getByRole("button", { name: "Cancel", exact: true }).click()

  return today
}

const scheduled = (page: Page) => page.getByRole("rowgroup", { name: "Scheduled" })

When(
  "I schedule {string} spending {string} in {string} every {string} from tomorrow on {string}",
  async ({ page }, payee: string, amount: string, category: string, repeat: string, account: string) => {
    await openAccount(page, account)
    const tomorrow = tomorrowOf(await todayOf(page))
    await page.getByRole("button", { name: "Add Transaction" }).click()
    const editor = page.getByLabel("Transaction being edited").first()
    await editor.getByLabel("Date").fill(tomorrow)
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await editor.getByRole("combobox", { name: "Category" }).selectOption({ label: category })
    await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
    await page.getByRole("combobox", { name: "Repeat" }).selectOption({ label: repeat })
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(scheduled(page).getByRole("row", { name: new RegExp(payee) })).toBeVisible()
  }
)

Then(
  "{string} on {string} is scheduled {int} months after tomorrow",
  async ({ page }, payee: string, account: string, months: number) => {
    await openAccount(page, account)
    const today = await todayOf(page)
    const expected = monthsAfter(tomorrowOf(today), months)
    const row = scheduled(page).getByRole("row", { name: new RegExp(payee) })
    await expect(row).toContainText(shownDay(expected))
  }
)

When("I enter the scheduled {string} on {string} now", async ({ page }, payee: string, account: string) => {
  await openAccount(page, account)
  await scheduled(page)
    .getByRole("button", { name: `Enter ${payee} now` })
    .click()
})

When(
  "I schedule {string} spending {string} in {string} every {string} from today on {string}",
  async ({ page }, payee: string, amount: string, category: string, repeat: string, account: string) => {
    await openAccount(page, account)
    await page.getByRole("button", { name: "Add Transaction" }).click()
    const editor = page.getByLabel("Transaction being edited").first()
    await editor.getByRole("combobox", { name: "Payee" }).fill(payee)
    await editor.getByRole("combobox", { name: "Category" }).selectOption({ label: category })
    await editor.getByRole("textbox", { name: "Outflow" }).fill(amount)
    await page.getByRole("combobox", { name: "Repeat" }).selectOption({ label: repeat })
    await page.getByRole("button", { name: "Save", exact: true }).click()
  }
)

Then("nothing is scheduled on {string}", async ({ page }, account: string) => {
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await openAccount(page, account)
  await expect(scheduled(page)).toHaveCount(0)
})
