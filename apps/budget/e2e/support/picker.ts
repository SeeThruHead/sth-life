import { expect } from "@playwright/test"
import type { Locator } from "@playwright/test"

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export const openPicker = async (scope: Locator): Promise<Locator> => {
  await scope.getByRole("button", { name: /^Category(:|$)/ }).click()
  const picker = scope.getByRole("dialog", { name: "Choose category" })
  await expect(picker).toBeVisible()

  return picker
}

const pickAction = async (picker: Locator, name: string) => {
  await picker.getByRole("button", { name, exact: true }).click()
}

export const pickCategory = async (scope: Locator, name: string) => {
  const picker = await openPicker(scope)
  if (name === "Split") return pickAction(picker, name)
  await picker.getByRole("searchbox", { name: "Search categories" }).fill(name)
  await picker
    .getByRole("option", { name: new RegExp(`^${escaped(name)}( |$)`) })
    .first()
    .click()
  await expect(picker).toHaveCount(0)
}
