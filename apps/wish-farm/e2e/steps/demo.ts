import { expect } from "@playwright/test"
import type { APIRequestContext } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { Given, When, Then } = createBdd(test)

const recognisable = ["4,321.98", "4321.98", "1,876.54", "1876.54", "765.43", "2,345.67", "2345.67"]

const rpc = async (request: APIRequestContext, headers: Record<string, string>, body: object) => {
  const response = await request.post("/mcp", {
    headers: { ...headers, "content-type": "application/json", accept: "application/json, text/event-stream" },
    data: body
  })

  expect(response.ok(), await response.text()).toBe(true)

  return response
}

const tool = (id: number, name: string, args: object) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name, arguments: args }
})

Given("my plan has cash, pay, a bill and a wish with amounts I'd recognise", async ({ page }) => {
  await page.getByRole("button", { name: "Settings", exact: true }).first().click()
  await page.getByLabel("Token name").fill("Demo seeder")
  await page.getByRole("button", { name: "Create token" }).click()
  const secret = (await page.locator("code").first().innerText()).trim()
  await page.getByRole("button", { name: "Done" }).click()
  const auth = { authorization: `Bearer ${secret}`, "mcp-protocol-version": "2025-06-18" }

  const opened = await rpc(page.request, auth, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "0" } }
  })

  const session = { ...auth, "mcp-session-id": opened.headers()["mcp-session-id"] ?? "" }
  await rpc(page.request, session, { jsonrpc: "2.0", method: "notifications/initialized" })

  const calls = [
    tool(2, "CountCash", { cash: 432198, floor: 0 }),
    tool(3, "AddIncome", { name: "Pay", cadence: { _tag: "SemiMonthly" }, landing: "onTheDay", amount: 187654 }),
    tool(4, "AddExpense", { name: "Rent", kind: "bill", cadence: { _tag: "Monthly", day: 1 }, amount: 76543 }),
    tool(5, "AddWish", { name: "Bike", cost: { _tag: "Fixed", amount: 234567 } })
  ]

  await calls.reduce(async (before, call) => {
    await before
    const response = await rpc(page.request, session, call)
    expect(await response.text()).not.toContain('"isError":true')
  }, Promise.resolve())
  await page.reload()
})

When("I turn {string} on", async ({ page }, label: string) => {
  const toggle = page.getByRole("switch", { name: label })
  await expect(toggle).toHaveAttribute("aria-checked", "false")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-checked", "true")
})

When("I turn {string} off", async ({ page }, label: string) => {
  const toggle = page.getByRole("switch", { name: label })
  await expect(toggle).toHaveAttribute("aria-checked", "true")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-checked", "false")
})

When("I switch to the calendar", async ({ page }) => {
  await page.getByRole("button", { name: "Calendar" }).click()
  await expect(page.getByRole("group").first()).toBeVisible()
})

When("I reload the page", async ({ page }) => {
  await page.reload()
  await expect(page.getByRole("button", { name: "Plan", exact: true }).first()).toBeVisible()
})

Then("no amount from my plan shows on screen", async ({ page }) => {
  await expect(page.getByText("$•••").first()).toBeVisible()
  const text = await page.locator("body").innerText()
  expect(text).not.toMatch(/\$\s?\d/)
  expect(text).not.toMatch(/\d[\d,]*\.\d{2}/)
  expect(recognisable.filter((amount) => text.includes(amount))).toEqual([])
})

Then("the amount {string} shows on screen", async ({ page }, amount: string) => {
  const text = await page.locator("body").innerText()
  expect(text, text.slice(0, 600)).toContain(amount)
})

When("I open the first thing in my setup", async ({ page }) => {
  await page.getByRole("button", { name: "Edit" }).first().click()
  await expect(page.locator("input").first()).toBeVisible()
})

Then("no field shows an amount", async ({ page }) => {
  const values = await page
    .locator("input")
    .evaluateAll((inputs) => inputs.flatMap((input) => (input instanceof HTMLInputElement ? [input.value] : [])))

  expect(values.length).toBeGreaterThan(0)
  expect(values.filter((value) => /\d[\d,]*\.\d{2}|^\s*\$?\d/.test(value))).toEqual([])
})
