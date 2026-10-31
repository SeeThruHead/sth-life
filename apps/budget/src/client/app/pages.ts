import type { Destination } from "./model.ts"

export type Tab = "budget" | "accounts" | "reports" | "settings"

export const phoneTabs: ReadonlyArray<{ readonly value: Tab; readonly label: string }> = [
  { value: "budget", label: "Budget" },
  { value: "accounts", label: "Accounts" },
  { value: "reports", label: "Reports" },
  { value: "settings", label: "Settings" }
]

export const tabOf = (at: Destination): Tab => {
  switch (at._tag) {
    case "Budget":
      return "budget"
    case "Settings":
      return "settings"
    case "Reports":
      return "reports"
    default:
      return "accounts"
  }
}

const destinations: { readonly [tab in Tab]: Destination } = {
  budget: { _tag: "Budget" },
  accounts: { _tag: "AccountList" },
  reports: { _tag: "Reports" },
  settings: { _tag: "Settings" }
}

export const destinationOf = (tab: Tab): Destination => destinations[tab]
