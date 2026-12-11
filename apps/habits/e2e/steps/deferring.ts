import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"

const { When, Then } = createBdd(test)

const swipeable = (page: Page) => page.locator("li[role=button][data-swipe=on]").last()

const drag = async (page: Page, selector: string, share: number) =>
  page.evaluate(
    ({ target, fraction }) => {
      const row = [...document.querySelectorAll(target)].at(-1)

      if (!(row instanceof HTMLElement)) throw new Error(`no row matches ${target}`)
      const box = row.getBoundingClientRect()
      const y = box.top + box.height / 2
      const start = box.right - 20

      const fire = (type: string, x: number) =>
        row.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 7,
            pointerType: "touch",
            isPrimary: true,
            clientX: x,
            clientY: y
          })
        )

      fire("pointerdown", start)
      Array.from({ length: 20 }, (_, step) => fire("pointermove", start - ((step + 1) / 20) * box.width * fraction))
      fire("pointerup", start - box.width * fraction)
      row.setAttribute("data-dragged", "yes")

      return row.getAttribute("aria-label")
    },
    { target: selector, fraction: share }
  )

const faceOffset = (page: Page, label: string) =>
  page.evaluate((name) => {
    const row = document.querySelector(`li[role=button][aria-label^="${name}"]`)
    const face = row?.lastElementChild

    if (!(face instanceof HTMLElement)) return Number.NaN
    const matrix = getComputedStyle(face).transform

    return matrix === "none" ? 0 : Number(matrix.split(",")[4])
  }, label)

When("I drag the last habit due today {int}% of the way left", async ({ page }, percent: number) => {
  await expect(swipeable(page)).toBeVisible()
  await drag(page, "li[role=button][data-swipe=on]", percent / 100)
})

const draggedName = async (page: Page) => (await page.locator("li[data-dragged=yes]").getAttribute("aria-label")) ?? ""

Then("that habit springs back and is still due", async ({ page }) => {
  const name = await draggedName(page)
  await expect.poll(() => faceOffset(page, name)).toBe(0)
  await expect(page.locator(`li[role=button][aria-label^="${name}"]`)).not.toContainText("Deferred")

  const strips = await page.evaluate(() =>
    [...document.querySelectorAll("li[role=button][data-swipe=on]")].map(
      (row) => row.firstElementChild?.getBoundingClientRect().width ?? 0
    )
  )

  expect(
    strips.every((width) => width === 0),
    "a Defer strip shows on a row at rest"
  ).toBe(true)
})

Then("that habit is put off, or I am told why it can't be", async ({ page }) => {
  const row = page.locator(`li[role=button][aria-label^="${await draggedName(page)}"]`)
  await expect(row.getByText("Deferred").or(page.getByText("There's no other day left this week"))).toBeVisible()
})

Then("a put-off habit doesn't move when dragged", async ({ page }) => {
  const putOff = page.locator("li[role=button][data-swipe=off]").filter({ hasText: "Deferred" })

  if ((await putOff.count()) === 0) return
  const name = (await putOff.first().getAttribute("aria-label")) ?? ""
  await drag(page, `li[role=button][aria-label^="${name}"]`, 0.4)
  expect(await faceOffset(page, name)).toBe(0)
  await expect(page.locator(`li[role=button][aria-label^="${name}"]`)).toContainText("Deferred")
})

When("I open the menu for the last habit due today", async ({ page }) => {
  const row = swipeable(page)
  await expect(row).toBeVisible()
  await row.evaluate((element) => element.setAttribute("data-dragged", "yes"))
  const more = row.getByRole("button", { name: /^More for / })

  if ((await more.count()) > 0) return more.click()
  const box = await row.boundingBox()

  if (box === null) throw new Error("the row is not on screen")
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
})

Then("nothing on Today can be selected", async ({ page }) => {
  const result = await page.evaluate(() => {
    const texts = [...document.querySelectorAll("h1, h2, p, li[role=button]")]

    const selectable = texts.filter((element) => {
      const style = getComputedStyle(element)

      return style.userSelect !== "none" && style.webkitUserSelect !== "none"
    })

    return { selected: window.getSelection()?.toString() ?? "", selectable: selectable.length, checked: texts.length }
  })

  expect(result.selected).toBe("")
  expect(result.checked).toBeGreaterThan(0)
  expect(result.selectable).toBe(0)
})
