import { expect } from "@playwright/test"
import type { Locator } from "@playwright/test"

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const fieldOf = (scope: Locator): Locator => scope.getByLabel(/^Category(:|$)/).first()

export const openPicker = async (scope: Locator): Promise<Locator> => {
  await fieldOf(scope).click()
  const picker = scope.getByRole("dialog", { name: "Choose category" })
  await expect(picker).toBeVisible()

  return picker
}

const searchOf = (scope: Locator, picker: Locator): Locator =>
  picker
    .getByRole("searchbox", { name: "Search categories" })
    .or(scope.getByRole("combobox", { name: /^Category(:|$)/ }))

export const pickCategory = async (scope: Locator, name: string) => {
  const picker = await openPicker(scope)
  await searchOf(scope, picker).first().fill(name)
  await picker
    .getByRole("option", { name: new RegExp(`^${escaped(name)}( |$)`) })
    .last()
    .click()
  await expect(picker).toHaveCount(0)
}
