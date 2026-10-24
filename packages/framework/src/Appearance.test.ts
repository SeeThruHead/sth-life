import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { Appearance, defaultAppearance } from "./Appearance.ts"

describe("appearance", () => {
  it("defaults to the soft look in the linen palette, light, and refuses a palette that doesn't exist", () => {
    expect(Schema.decodeSync(Appearance)(defaultAppearance)).toEqual({
      look: "soft",
      palette: "linen",
      mode: "light"
    })
    expect(Schema.is(Appearance)({ look: "soft", palette: "neon", mode: "light" })).toBe(false)
  })
})
