import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { KeysInput, bound, chordOf, conflicts, describe as described, hints, sequenceOf, step } from "./Keymap.ts"
import type { Command, Pressed } from "./Keymap.ts"

const commands: ReadonlyArray<Command> = [
  { id: "undo", title: "Undo", group: "Edit", keys: ["Mod+z"] },
  { id: "redo", title: "Redo", group: "Edit", keys: ["Mod+Shift+z", "Ctrl+y"] },
  { id: "new", title: "New transaction", group: "Transactions", keys: ["Ctrl+a n", "n"] },
  { id: "net-worth", title: "Net worth", group: "Go", keys: ["Ctrl+a g w"] },
  { id: "budget", title: "Budget", group: "Go", keys: ["Ctrl+a g b"] },
  { id: "save", title: "Save", group: "Transactions", keys: ["Shift+Enter"], inFields: true },
  { id: "help", title: "Keyboard help", group: "Help", keys: ["?"] }
]

const press = (key: string, extra: Partial<Pressed> = {}): Pressed => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...extra
})

const keymap = bound(commands, {})

describe("Keymap", () => {
  it("reads a key press as a chord: modifiers in a fixed order, letters lowercased, Shift kept only where it matters", () => {
    expect(chordOf(press("Z", { metaKey: true, shiftKey: true }))).toBe("Shift+Meta+z")
    expect(chordOf(press("a", { ctrlKey: true, altKey: true }))).toBe("Ctrl+Alt+a")
    expect(chordOf(press("?", { shiftKey: true }))).toBe("?")
    expect(chordOf(press("Enter", { shiftKey: true }))).toBe("Shift+Enter")
    expect(chordOf(press(" "))).toBe("Space")
    expect(chordOf(press("Shift", { shiftKey: true }))).toBeUndefined()
  })

  it("Mod is Cmd or Ctrl, but not both and not neither", () => {
    expect(step(keymap, [], press("z", { metaKey: true }), false)).toEqual({ _tag: "Ran", command: "undo" })
    expect(step(keymap, [], press("z", { ctrlKey: true }), false)).toEqual({ _tag: "Ran", command: "undo" })
    expect(step(keymap, [], press("z", { ctrlKey: true, metaKey: true }), false)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, [], press("z"), false)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, [], press("z", { metaKey: true, altKey: true }), false)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, [], press("Z", { metaKey: true, shiftKey: true }), false)).toEqual({
      _tag: "Ran",
      command: "redo"
    })
    expect(step(keymap, [], press("y", { ctrlKey: true }), false)).toEqual({ _tag: "Ran", command: "redo" })
    expect(step(keymap, [], press("y", { metaKey: true }), false)).toEqual({ _tag: "Ignored" })
  })

  it("a leader waits for the rest of its sequence, runs it, and Escape or a key nothing starts with cancels", () => {
    const leader = step(keymap, [], press("a", { ctrlKey: true }), false)
    expect(leader).toEqual({ _tag: "Waiting", pending: ["Ctrl+a"] })
    const go = step(keymap, ["Ctrl+a"], press("g"), false)
    expect(go).toEqual({ _tag: "Waiting", pending: ["Ctrl+a", "g"] })
    expect(step(keymap, ["Ctrl+a", "g"], press("w"), false)).toEqual({ _tag: "Ran", command: "net-worth" })
    expect(step(keymap, ["Ctrl+a"], press("n"), true)).toEqual({ _tag: "Ran", command: "new" })
    expect(step(keymap, ["Ctrl+a"], press("Escape"), false)).toEqual({ _tag: "Cancelled" })
    expect(step(keymap, ["Ctrl+a"], press("x"), false)).toEqual({ _tag: "Cancelled" })
    expect(step(keymap, [], press("Shift", { shiftKey: true }), false)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, ["Ctrl+a"], press("Shift", { shiftKey: true }), false)).toEqual({
      _tag: "Waiting",
      pending: ["Ctrl+a"]
    })
  })

  it("while typing in a field only keys with Cmd, Ctrl or Alt count, unless the command is meant for fields", () => {
    expect(step(keymap, [], press("n"), true)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, [], press("n"), false)).toEqual({ _tag: "Ran", command: "new" })
    expect(step(keymap, [], press("?", { shiftKey: true }), true)).toEqual({ _tag: "Ignored" })
    expect(step(keymap, [], press("Enter", { shiftKey: true }), true)).toEqual({ _tag: "Ran", command: "save" })
    expect(step(keymap, [], press("a", { ctrlKey: true }), true)).toEqual({ _tag: "Waiting", pending: ["Ctrl+a"] })
  })

  it("a person's own keys replace a command's defaults, and an empty list unbinds it", () => {
    const mine = bound(commands, { undo: ["Ctrl+u"], help: [] })

    expect(step(mine, [], press("u", { ctrlKey: true }), false)).toEqual({ _tag: "Ran", command: "undo" })
    expect(step(mine, [], press("z", { metaKey: true }), false)).toEqual({ _tag: "Ignored" })
    expect(step(mine, [], press("?", { shiftKey: true }), false)).toEqual({ _tag: "Ignored" })
  })

  it("after the leader the hint lists each next key with what it does, or how many commands follow it", () => {
    expect(hints(keymap, ["Ctrl+a"])).toEqual([
      { key: "n", title: "New transaction" },
      { key: "g", title: "2 more" }
    ])
    expect(hints(keymap, ["Ctrl+a", "g"])).toEqual([
      { key: "w", title: "Net worth" },
      { key: "b", title: "Budget" }
    ])
  })

  it("two commands on the same keys, or one whose keys start another's, conflict", () => {
    const clashing = bound(commands, { help: ["Ctrl+a g"], budget: ["n"] })

    expect(conflicts(keymap)).toEqual([])
    expect(conflicts(clashing)).toEqual([
      { keys: "n", commands: ["new", "budget"] },
      { keys: "Ctrl+a g", commands: ["net-worth", "help"] }
    ])
  })

  it("shows keys the way the platform writes them", () => {
    expect(described("Mod+Shift+p", true)).toBe("⇧⌘P")
    expect(described("Mod+Shift+p", false)).toBe("Ctrl+Shift+P")
    expect(described("Ctrl+a g w", true)).toBe("⌃A G W")
    expect(described("Alt+Enter", false)).toBe("Alt+Enter")
    expect(described("ArrowDown", false)).toBe("↓")
    expect(sequenceOf(" Ctrl+a  n ")).toEqual(["Ctrl+a", "n"])
    expect(described("Hyper+x", true)).toBe("HyperX")
  })

  it("typed keys read as bindings separated by commas, a blank leaves none, and anything else says how to write them", () => {
    const decode = Schema.decodeExit(KeysInput)

    expect(Schema.decodeSync(KeysInput)(" Mod+z ,  Ctrl+a  g w ,")).toEqual(["Mod+z", "Ctrl+a g w"])
    expect(Schema.decodeSync(KeysInput)("  ")).toEqual([])
    expect(Schema.decodeSync(KeysInput)("Shift+Enter, ?, F5")).toEqual(["Shift+Enter", "?", "F5"])
    expect(decode("Command+z")._tag).toBe("Failure")
    expect(decode("ctrl+a")._tag).toBe("Failure")
    expect(Schema.encodeSync(KeysInput)(["Mod+z", "Ctrl+y"])).toBe("Mod+z, Ctrl+y")
  })
})
