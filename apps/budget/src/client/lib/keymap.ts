import type { Command } from "@sth-life/framework/Keymap.ts"

export const commands: ReadonlyArray<Command> = [
  { id: "undo", title: "Undo", group: "Edit", keys: ["Mod+z"] },
  { id: "redo", title: "Redo", group: "Edit", keys: ["Mod+Shift+z", "Ctrl+y"] },
  { id: "new-transaction", title: "New transaction", group: "Transactions", keys: ["Ctrl+a n"] },
  { id: "go.budget", title: "Go to the budget", group: "Go to", keys: ["Ctrl+a g b"] },
  { id: "go.accounts", title: "Go to all accounts", group: "Go to", keys: ["Ctrl+a g a"] },
  { id: "go.reports", title: "Go to reports", group: "Go to", keys: ["Ctrl+a g r"] },
  { id: "go.net-worth", title: "Go to net worth", group: "Go to", keys: ["Ctrl+a g w"] },
  { id: "go.spending", title: "Go to spending", group: "Go to", keys: ["Ctrl+a g p"] },
  { id: "go.income-expense", title: "Go to income vs expense", group: "Go to", keys: ["Ctrl+a g i"] },
  { id: "go.settings", title: "Go to settings", group: "Go to", keys: ["Ctrl+a g s"] }
]
