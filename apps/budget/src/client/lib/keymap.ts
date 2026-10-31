import type { Command } from "@sth-life/framework/Keymap.ts"

export const commands: ReadonlyArray<Command> = [
  { id: "undo", title: "Undo", group: "Edit", keys: ["Mod+z"] },
  { id: "redo", title: "Redo", group: "Edit", keys: ["Mod+Shift+z", "Ctrl+y"] },
  { id: "palette", title: "Command palette", group: "Edit", keys: ["Mod+Shift+p"] },
  { id: "help", title: "Keyboard shortcuts", group: "Edit", keys: ["?"] },
  { id: "new-transaction", title: "New transaction", group: "Transactions", keys: ["Ctrl+a n", "n"] },
  { id: "go.budget", title: "Go to the budget", group: "Go to", keys: ["Ctrl+a g b"] },
  { id: "go.accounts", title: "Go to all accounts", group: "Go to", keys: ["Ctrl+a g a"] },
  { id: "go.reports", title: "Go to reports", group: "Go to", keys: ["Ctrl+a g r"] },
  { id: "go.net-worth", title: "Go to net worth", group: "Go to", keys: ["Ctrl+a g w"] },
  { id: "go.spending", title: "Go to spending", group: "Go to", keys: ["Ctrl+a g p"] },
  { id: "go.income-expense", title: "Go to income vs expense", group: "Go to", keys: ["Ctrl+a g i"] },
  { id: "go.settings", title: "Go to settings", group: "Go to", keys: ["Ctrl+a g s"] },
  { id: "pane.left", title: "Move to the pane on the left", group: "Panes", keys: ["Ctrl+h"] },
  { id: "pane.right", title: "Move to the pane on the right", group: "Panes", keys: ["Ctrl+l"] },
  { id: "pane.down", title: "Move to the pane below", group: "Panes", keys: ["Ctrl+j"] },
  { id: "pane.up", title: "Move to the pane above", group: "Panes", keys: ["Ctrl+k"] },
  { id: "item.next", title: "Next row", group: "Panes", keys: ["j", "ArrowDown"] },
  { id: "item.previous", title: "Previous row", group: "Panes", keys: ["k", "ArrowUp"] },
  { id: "item.first", title: "First row", group: "Panes", keys: ["g g"] },
  { id: "item.last", title: "Last row", group: "Panes", keys: ["Shift+g"] },
  { id: "item.open", title: "Open or edit the row", group: "Panes", keys: ["Enter"] }
]
