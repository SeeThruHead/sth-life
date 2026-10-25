import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "./contract.ts"

const accepts = (input: Schema.Top, value: unknown) => Schema.is(Schema.toType(input))(value)

describe("account contract", () => {
  it("every action tells an agent what it does", () => {
    ;[GetProfile, UpdatePreferences, CreateApiToken, RevokeApiToken].forEach((action) =>
      expect(action.description.length, action.name).toBeGreaterThan(20)
    )
  })

  it("a token is created only with a real name and revoked only by a real id", () => {
    expect(accepts(CreateApiToken.input, { name: "Codex" })).toBe(true)
    expect(accepts(CreateApiToken.input, { name: "" })).toBe(false)
    expect(accepts(CreateApiToken.input, {})).toBe(false)
    expect(accepts(RevokeApiToken.input, { tokenId: "01900000-0000-7000-8000-000000000001" })).toBe(true)
    expect(accepts(RevokeApiToken.input, { tokenId: "not-an-id" })).toBe(false)
  })

  it("preferences change one field at a time, and only to values a person can pick", () => {
    expect(accepts(UpdatePreferences.input, {})).toBe(true)
    expect(accepts(UpdatePreferences.input, { appearance: { look: "calm", palette: "moss", mode: "dark" } })).toBe(true)
    expect(accepts(UpdatePreferences.input, { appearance: { look: "loud", palette: "moss", mode: "dark" } })).toBe(
      false
    )
    expect(accepts(GetProfile.input, { withTokens: true })).toBe(true)
    expect(accepts(GetProfile.input, { withTokens: "yes" })).toBe(false)
  })
})
