import type { Page } from "./model.ts"

type DeskGroup = "Plan" | "Manage"

type Entry = { readonly page: Page; readonly label: string; readonly desk: DeskGroup }

export const pages: ReadonlyArray<Entry> = [
  { page: "plan", label: "Plan", desk: "Plan" },
  { page: "setup", label: "Setup", desk: "Plan" },
  { page: "settings", label: "Settings", desk: "Manage" }
]

export const phoneTabs = pages.map((entry) => ({ value: entry.page, label: entry.label }))

export const deskGroups = (["Plan", "Manage"] as const).map((title) => ({
  title,
  items: pages.filter((entry) => entry.desk === title).map((entry) => ({ value: entry.page, label: entry.label }))
}))
