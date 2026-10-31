import type { Destination } from "./model.ts"

export type Tab = "budget" | "accounts" | "settings"

export const phoneTabs: ReadonlyArray<{ readonly value: Tab; readonly label: string }> = [
  { value: "budget", label: "Budget" },
  { value: "accounts", label: "Accounts" },
  { value: "settings", label: "Settings" }
]

export const tabOf = (at: Destination): Tab => {
  if (at._tag === "Budget") return "budget"

  return at._tag === "Settings" ? "settings" : "accounts"
}

export const destinationOf = (tab: Tab): Destination => {
  if (tab === "budget") return { _tag: "Budget" }

  return tab === "settings" ? { _tag: "Settings" } : { _tag: "AccountList" }
}
