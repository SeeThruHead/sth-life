import { expect } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import { readStack } from "../support/stack.ts"

const { When, Then } = createBdd(test)

const unseen = ["Log in", "can't be reached", "answered", "You're offline"]

When("I keep watching the page", async ({ page }) => {
  await page.evaluate((hidden) => {
    const root = document.documentElement

    const looked = () => {
      const text = document.body.innerText

      if (!text.includes("Vitamins")) return root.setAttribute("data-left", text.slice(0, 120))

      if (hidden.some((word) => text.includes(word))) root.setAttribute("data-left", text.slice(0, 120))
    }

    root.setAttribute("data-watching", "yes")
    new MutationObserver(looked).observe(document.body, { subtree: true, childList: true, characterData: true })
  }, unseen)
})

type Watched = { readonly watching: string | null; readonly left: string | null }

const watched = (): Watched => ({
  watching: document.documentElement.getAttribute("data-watching"),
  left: document.documentElement.getAttribute("data-left")
})

const control = async (path: "restart" | "deploy") => {
  const response = await fetch(new URL(path, readStack().collectorUrl), { method: "POST" })
  expect(response.ok).toBe(true)
}

When("the server restarts", async () => {
  await control("restart")
})

When("a new build is deployed", async () => {
  await control("deploy")
})

const entry = () => document.querySelector('script[type="module"][src]')?.getAttribute("src") ?? ""

When("I leave the page after a deploy", async ({ page }) => {
  const loaded = page.waitForEvent("load")
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await loaded
})

Then("the page runs the new build", async ({ page }) => {
  expect(await page.evaluate(entry)).toContain("-next")
})

When("I come back to the page", async ({ page }) => {
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"))
    globalThis.dispatchEvent(new Event("online"))
  })
  await page.waitForTimeout(3000)
})

Then("the page never reloaded or left Today", async ({ page }) => {
  await page.waitForTimeout(1000)
  const watch = await page.evaluate(watched)
  expect(watch.watching, "the page reloaded, so what it was showing went away").toBe("yes")
  expect(watch.left, "the page showed something other than Today").toBeNull()
})
