import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import type { User } from "../support/fixtures.ts"

const { Given, When, Then } = createBdd(test)

const go = async (page: Page, destination: string) => {
  await page.getByRole("button", { name: destination, exact: true }).first().click()
}

const signUp = async (page: Page, user: User) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Sign up", exact: true }).click()
  await page.getByLabel("Your name").fill("Shane")
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Password").fill(user.password)
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("button", { name: "Plan", exact: true }).first()).toBeVisible({ timeout: 30_000 })
}

Given("I sign up", async ({ page, user }) => {
  await signUp(page, user)
  await expect(page.getByRole("button", { name: "Plan", exact: true }).first()).toBeVisible()
})

When("I go to {string}", async ({ page }, destination: string) => {
  await go(page, destination)
})

When("I choose the {string} theme", async ({ page }, theme: string) => {
  await page.getByRole("group", { name: "Theme" }).getByRole("button", { name: theme }).click()
})

When("I create the agent token {string}", async ({ page }, name: string) => {
  await page.getByLabel("Token name").fill(name)
  await page.getByRole("button", { name: "Create token" }).click()
})

Then("I see {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text).first()).toBeVisible()
})

Then("the {string} trace reaches the database through {string}", async ({ traces }, root: string, action: string) => {
  const trace = await traces.expectTrace(root, [action, "sql.transaction", "sqlite"])
  const span = trace.spans.find((candidate) => candidate.attributes["action"] === action)
  expect(span?.attributes["outcome"]).toBe("ok")
  expect(trace.spans.map((candidate) => candidate.service)).toContain("wish-farm-web")
})

When("I log out", async ({ page }) => {
  await go(page, "Settings")
  await page.getByRole("button", { name: "Log out" }).click()
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible()
})

When("I log in with the wrong password", async ({ page, user }) => {
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Password").fill(`${user.password} wrong`)
  await page.getByRole("button", { name: "Continue" }).click()
})

When("I log in", async ({ page, user }) => {
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Password").fill(user.password)
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("button", { name: "Plan", exact: true }).first()).toBeVisible()
})

Then("the {string} theme is chosen", async ({ page }, theme: string) => {
  await expect(page.getByRole("group", { name: "Theme" }).getByRole("button", { name: theme })).toHaveAttribute(
    "aria-pressed",
    "true"
  )
})
