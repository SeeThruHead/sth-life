import { assert, describe, expect, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import * as Form from "../Form.ts"
import { Look, Mode, Palette } from "../Appearance.ts"
import {
  BadCredentials,
  DisplayName,
  Password,
  PasswordHash,
  Subject,
  Username,
  UsernameTaken,
  passwordSubject
} from "./Account.ts"
import { ApiTokenName, ApiTokenNotFound, Secret, SecretHash } from "./ApiToken.ts"
import { PreferencesPatch, StoredSettings, applyPatch, defaultPreferences } from "./Preferences.ts"
import { ApiTokenId } from "@sth-life/kernel/Ids.ts"

describe("identity model", () => {
  it("usernames are lowercase handles and any non-empty password is accepted", () => {
    assert.isTrue(Schema.is(Username)("shane.k"))
    assert.isFalse(Schema.is(Username)("Shane"))
    assert.isFalse(Schema.is(Username)("ab"))
    assert.isFalse(Schema.is(Password)(""))
    assert.isTrue(Schema.is(Password)("a"))
  })

  it.prop("a patch changes exactly the fields it names", { patch: Arbitrary.schema(PreferencesPatch) }, ({ patch }) => {
    const patched = applyPatch(defaultPreferences, patch)

    Object.entries(defaultPreferences).forEach(([key, value]) => {
      const changed = Object.hasOwn(patch, key)
      assert.deepStrictEqual(Reflect.get(patched, key), changed ? Reflect.get(patch, key) : value)
    })
  })

  it("settings saved before a field existed decode with that field's default", () => {
    assert.deepStrictEqual(Schema.decodeSync(StoredSettings)({}), {
      appearance: defaultPreferences.appearance,
      hideFromAgents: defaultPreferences.hideFromAgents,
      keys: {}
    })
  })

  it("password accounts get their own subject, apart from single sign-on ones", () => {
    assert.strictEqual(passwordSubject(Username.make("shane")), "password|shane")
  })

  it("errors explain themselves in plain words", () => {
    assert.strictEqual(
      new UsernameTaken({ username: Username.make("shane") }).message,
      "The username shane is already taken"
    )
    assert.strictEqual(new BadCredentials().message, "That username and password don't match")
    assert.strictEqual(
      new ApiTokenNotFound({ tokenId: ApiTokenId.make("01900000-0000-7000-8000-000000000001") })._tag,
      "ApiTokenNotFound"
    )
  })
})

describe("what a person is told", () => {
  it("names are trimmed, present and short, and say so in plain words", () => {
    expect(Form.messages(DisplayName, " Shane")).toEqual(["Remove the spaces at the start and end"])
    expect(Form.messages(DisplayName, "")).toEqual(["Enter your name"])
    expect(Form.messages(DisplayName, "s".repeat(121))).toEqual(["Use 120 characters or fewer"])
    expect(Form.messages(DisplayName, "s".repeat(120))).toEqual([])
  })

  it("a username must be a whole lowercase handle, not just start like one", () => {
    expect(Form.messages(Username, "")).toEqual(["Enter a username"])
    expect(Form.messages(Username, "shane!")).toEqual([
      "3 to 32 characters: lowercase letters, digits, dot, dash or underscore"
    ])
    expect(Form.messages(Username, "s".repeat(33))).toEqual([
      "3 to 32 characters: lowercase letters, digits, dot, dash or underscore"
    ])
    expect(Form.messages(Username, "shane.k")).toEqual([])
  })

  it("a password may be anything up to 200 characters", () => {
    expect(Form.messages(Password, "")).toEqual(["Enter a password"])
    expect(Form.messages(Password, "p".repeat(201))).toEqual(["Use 200 characters or fewer"])
    expect(Form.messages(Password, "p".repeat(200))).toEqual([])
  })

  it("an agent token's name is trimmed, present and short", () => {
    expect(Form.messages(ApiTokenName, " Codex")).toEqual(["Remove the spaces at the start and end"])
    expect(Form.messages(ApiTokenName, "")).toEqual(["Name the token after the agent that will use it"])
    expect(Form.messages(ApiTokenName, "c".repeat(81))).toEqual(["Use 80 characters or fewer"])
  })
})

describe("what the server will store", () => {
  it("only an argon2id hash is accepted as a password hash", () => {
    expect(Schema.is(PasswordHash)("$argon2id$v=19$m=65536,t=2,p=1$abc")).toBe(true)
    expect(Schema.is(PasswordHash)("plain$argon2id$v=19")).toBe(false)
    expect(Schema.is(PasswordHash)("$argon2i$v=19")).toBe(false)
  })

  it("a secret is at least 32 characters and its hash is exactly 64 lowercase hex digits", () => {
    expect(Schema.is(Secret)("s".repeat(32))).toBe(true)
    expect(Schema.is(Secret)("s".repeat(31))).toBe(false)
    expect(Schema.is(SecretHash)("a".repeat(64))).toBe(true)
    expect(Schema.is(SecretHash)("a".repeat(65))).toBe(false)
    expect(Schema.is(SecretHash)(`x${"a".repeat(64)}`)).toBe(false)
    expect(Schema.is(SecretHash)("A".repeat(64))).toBe(false)
  })

  it("a subject from Pocket ID can't be empty", () => {
    expect(Schema.is(Subject)("")).toBe(false)
    expect(Schema.is(Subject)("https://id.example/|shane")).toBe(true)
  })

  it("every look, palette and mode a person can choose is accepted", () => {
    const choices = {
      look: ["soft", "crisp", "calm"],
      palette: ["linen", "ember", "tide", "moss", "dusk", "graphite", "bloom", "ynab"],
      mode: ["light", "dark"]
    }

    choices.look.forEach((look) => expect(Schema.is(Look)(look)).toBe(true))
    choices.palette.forEach((palette) => expect(Schema.is(Palette)(palette)).toBe(true))
    choices.mode.forEach((mode) => expect(Schema.is(Mode)(mode)).toBe(true))
    expect(Schema.is(Palette)("")).toBe(false)
  })
})
