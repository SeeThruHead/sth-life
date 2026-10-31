import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { bound } from "@sth-life/framework/Keymap.ts"
import { commands } from "./keymap.ts"
import { entriesOf, helpGroups, matches, paletteKey } from "./palette.ts"

const bindings = bound(commands, {})
const accounts = [{ id: "a1", name: "Chequing" }]

describe("the command palette's entries", () => {
  it("lists what can be run with its first shortcut, then each account, but not row moves or the palette itself", () => {
    const entries = entriesOf(bindings, accounts, true)

    expect(entries[0]).toEqual({ id: "command:undo", title: "Undo", group: "Edit", keys: "⌘Z" })
    expect(entries.at(-1)).toEqual({ id: "account:a1", title: "Open Chequing", group: "Accounts", keys: "" })
    expect(entries.some((entry) => entry.id === "command:palette")).toBe(false)
    expect(entries.some((entry) => entry.id.startsWith("command:item."))).toBe(false)
    expect(entries.some((entry) => entry.id.startsWith("command:pane."))).toBe(false)
    expect(entriesOf(bound(commands, { undo: [] }), [], false)[0]).toMatchObject({ id: "command:undo", keys: "" })
  })

  it("keyboard help lists every command under its group with all its keys", () => {
    const groups = helpGroups(bound(commands, { undo: [] }), false)

    expect(groups[0]).toMatchObject({ group: "Edit" })
    expect(groups[0]?.rows.slice(0, 2)).toEqual([
      { title: "Undo", keys: "" },
      { title: "Redo", keys: "Ctrl+Shift+Z, Ctrl+Y" }
    ])
    expect(groups.map((group) => group.group)).toEqual(["Edit", "Transactions", "Go to", "Panes"])
  })

  it("a search narrows and ranks them", () => {
    expect(matches(bindings, accounts, false, "cheq").map((entry) => entry.id)).toEqual(["account:a1"])
  })

  it("arrows or Ctrl+J/K/N/P move, Enter runs, Escape closes and other keys type", () => {
    expect(paletteKey("ArrowDown", false)).toEqual(Option.some({ _tag: "Move", step: 1 }))
    expect(paletteKey("j", true)).toEqual(Option.some({ _tag: "Move", step: 1 }))
    expect(paletteKey("ArrowUp", false)).toEqual(Option.some({ _tag: "Move", step: -1 }))
    expect(paletteKey("P", true)).toEqual(Option.some({ _tag: "Move", step: -1 }))
    expect(paletteKey("Enter", false)).toEqual(Option.some({ _tag: "Choose" }))
    expect(paletteKey("Escape", false)).toEqual(Option.some({ _tag: "Close" }))
    expect(paletteKey("j", false)).toEqual(Option.none())
  })
})
