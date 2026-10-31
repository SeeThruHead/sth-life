import { describe, expect, it } from "vitest"
import { stepOf } from "./undoKeys.ts"

const pressed = (key: string, extra: Partial<Parameters<typeof stepOf>[0]> = {}) => ({
  key,
  metaKey: true,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  typing: false,
  ...extra
})

describe("undo keys", () => {
  it("Cmd or Ctrl with Z undoes, with Shift redoes, and Ctrl+Y redoes too", () => {
    expect(stepOf(pressed("z"))).toBe("undo")
    expect(stepOf(pressed("Z", { shiftKey: true }))).toBe("redo")
    expect(stepOf(pressed("z", { metaKey: false, ctrlKey: true }))).toBe("undo")
    expect(stepOf(pressed("y", { metaKey: false, ctrlKey: true }))).toBe("redo")
  })

  it("typing in a field, other keys, Alt, both or neither modifier leave the browser alone", () => {
    expect(stepOf(pressed("z", { typing: true }))).toBeUndefined()
    expect(stepOf(pressed("x"))).toBeUndefined()
    expect(stepOf(pressed("y", { shiftKey: true }))).toBeUndefined()
    expect(stepOf(pressed("z", { altKey: true }))).toBeUndefined()
    expect(stepOf(pressed("z", { ctrlKey: true }))).toBeUndefined()
    expect(stepOf(pressed("z", { metaKey: false }))).toBeUndefined()
  })
})
