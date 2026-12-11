import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const inspector = (page: Page) => page.getByLabel("Inspector").first()

const closeSheet = async (page: Page) => {
  const sheet = page.getByRole("dialog", { name: "Inspector" })

  if ((await sheet.count()) > 0) await sheet.getByRole("button", { name: "Close inspector" }).click()
  await expect(sheet).toHaveCount(0)
}

const select = async (page: Page, name: string) => {
  await closeSheet(page)
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
  const row = page.getByRole("table", { name: "Budget" }).getByRole("row", { name: new RegExp(`Rename ${name}`) })
  const box = await row.boundingBox()
  await row.click({ position: { x: 6, y: (box?.height ?? 40) - 6 } })
  await expect(inspector(page)).toContainText(name)
}

When(
  "I set a {string} target of {string} on {string}",
  async ({ page }, kind: string, amount: string, name: string) => {
    await select(page, name)
    await inspector(page)
      .getByRole("button", { name: /^(Create Target|Edit)$/ })
      .click()
    await inspector(page).getByRole("group", { name: "Target kind" }).getByRole("button", { name: kind }).click()
    await inspector(page).getByRole("textbox", { name: "Target amount" }).fill(amount)

    if (kind === "Yearly") await inspector(page).getByLabel("Target date").fill("2026-12-31")
    await inspector(page).getByRole("button", { name: "Save Target" }).click()
    await expect(inspector(page).getByRole("button", { name: "Save Target" })).toHaveCount(0)
    await closeSheet(page)
  }
)

Then("{string} still needs {string}", async ({ page }, name: string, amount: string) => {
  await select(page, name)
  await expect(inspector(page)).toContainText(`Still Needed${amount}`)
  await closeSheet(page)
})

Then("{string} is {string} funded", async ({ page }, name: string, share: string) => {
  await select(page, name)
  await expect(inspector(page).getByRole("img", { name: `${share} funded` })).toBeVisible()
  await closeSheet(page)
})

Then("{string} has a target", async ({ page }, name: string) => {
  await select(page, name)
  await expect(inspector(page)).toContainText("Still Needed")
  await closeSheet(page)
})

When("I remove the target on {string}", async ({ page }, name: string) => {
  await select(page, name)
  await inspector(page).getByRole("button", { name: "Edit" }).click()
  await inspector(page).getByRole("button", { name: "Delete" }).click()
  await expect(inspector(page)).toContainText("No target set.")
  await closeSheet(page)
})

Then("{string} has no target", async ({ page }, name: string) => {
  await select(page, name)
  await expect(inspector(page)).toContainText("No target set.")
  await expect(inspector(page)).not.toContainText("Still Needed")
  await expect(page.getByRole("table", { name: "Budget" }).getByRole("img", { name: /^Target: / })).toHaveCount(0)
  await closeSheet(page)
})

const panelOf = (page: Page) =>
  page.getByRole("dialog", { name: "Inspector" }).or(page.getByRole("complementary", { name: "Inspector" }))

When("I remove the target on {string} with the inspector left open", async ({ page }, name: string) => {
  await select(page, name)
  await inspector(page).getByRole("button", { name: "Edit" }).click()
  await panelOf(page).evaluate((panel) => panel.scrollTo(0, panel.scrollHeight))
  await inspector(page).getByRole("button", { name: "Delete" }).click()
  await expect(inspector(page)).toContainText("No target set.")
})

Then("the inspector's heading {string} is in view", async ({ page }, name: string) => {
  const panel = await panelOf(page).boundingBox()
  const heading = await inspector(page).getByRole("heading", { name, level: 2 }).boundingBox()
  expect((heading?.y ?? 0) - (panel?.y ?? 0)).toBeGreaterThanOrEqual(12)
  await closeSheet(page)
})
