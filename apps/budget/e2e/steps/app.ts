import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import type { User } from "../support/fixtures.ts"
import type { Trace } from "../support/traces.ts"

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
  await expect(page.getByRole("heading", { name: "Start your budget" })).toBeVisible({ timeout: 30_000 })
}

const startBudget = async (page: Page, name: string) => {
  await page.getByLabel("Budget name").fill(name)
  await page.getByRole("button", { name: "Create budget" }).click()
}

Given("I sign up", async ({ page, user }) => {
  await signUp(page, user)
  await expect(page.getByRole("heading", { name: "Start your budget" })).toBeVisible()
})

Given("I have a budget", async ({ page, user }) => {
  await signUp(page, user)
  await startBudget(page, "Household")
  await expect(page.getByRole("button", { name: /Ready to Assign$/ })).toBeVisible()
})

When("I start the budget {string}", async ({ page }, name: string) => {
  await startBudget(page, name)
})

Then("Ready to Assign is {string}", async ({ page }, amount: string) => {
  await page.getByRole("button", { name: "Budget", exact: true }).first().click()
  await expect(page.getByRole("button", { name: `${amount} Ready to Assign` })).toBeVisible()
})

const pushed = (trace: Trace, event: string): boolean =>
  trace.spans.some((span) => span.name === "Sync.Push" && String(span.attributes["events"]).includes(event))

const stored = (trace: Trace): boolean =>
  ["EventLog.append", "EventLogRepo.append", "sqlite"].every((name) => trace.spans.some((span) => span.name === name))

Then("the server stores the phone's {string}", async ({ traces }, event: string) => {
  const found = async () => (await traces.all()).some((trace) => pushed(trace, event) && stored(trace))
  await expect.poll(found, { message: `a sync push of ${event} stored in the database`, timeout: 30_000 }).toBe(true)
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
  expect(trace.spans.map((candidate) => candidate.service)).toContain("budget-web")
})
