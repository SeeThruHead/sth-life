import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When } = createBdd(test)

When("I press Cmd+Z", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+z")
})

When("I press Cmd+Shift+Z", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+Shift+z")
})

When("I press the {string} button", async ({ page }, name: "Undo" | "Redo") => {
  await page.getByRole("button", { name, exact: true }).first().click()
})
