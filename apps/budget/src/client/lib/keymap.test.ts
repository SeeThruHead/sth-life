import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { KeysInput, bound, conflicts } from "@sth-life/framework/Keymap.ts"
import { commands } from "./keymap.ts"

describe("budget's keyboard commands", () => {
  it("each has its own id and the defaults never clash", () => {
    expect(new Set(commands.map((command) => command.id)).size).toBe(commands.length)
    expect(conflicts(bound(commands, {}))).toEqual([])
  })

  it("every default could have been typed into Settings", () => {
    const typed = commands.map((command) => Schema.decodeSync(KeysInput)(command.keys.join(", ")))

    expect(typed).toEqual(commands.map((command) => command.keys))
  })
})
