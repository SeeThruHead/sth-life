import { describe, expect, it } from "vitest"
import { Option, Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import * as Auth from "./auth/update.ts"
import * as Settings from "./settings/update.ts"
import * as SettingsProps from "./settings/props.ts"
import { data } from "../sample/sample.ts"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

describe("sign in form", () => {
  it("validates credentials, normalizes submitted names, and prevents duplicate submission", () => {
    const empty = Auth.update(Auth.initial, Auth.Message.Submitted()).model
    expect(Form.errors(empty.username)).toEqual(["Enter a username"])
    expect(Form.errors(empty.password)).toEqual(["Enter a password"])
    expect(Form.errors(empty.displayName)).toEqual([])
    const username = Auth.update(Auth.initial, Auth.Message.ChangedUsername({ value: " SHANE " })).model
    expect(Form.errors(Auth.update(username, Auth.Message.Submitted()).model.password)).toEqual(["Enter a password"])
    const odd = Auth.update(Auth.initial, Auth.Message.ChangedUsername({ value: "a!" })).model
    expect(Form.errors(Auth.update(odd, Auth.Message.LeftUsername()).model.username)).toEqual([
      "3 to 32 characters: lowercase letters, digits, dot, dash or underscore"
    ])
    const password = Auth.update(username, Auth.Message.ChangedPassword({ value: " secret " })).model
    const submitted = Auth.update(password, Auth.Message.Submitted())
    expect(submitted.model.busy).toBe(true)
    expect(submitted.outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "login", username: "shane", password: " secret ", displayName: "" })
    )
    expect(Auth.update(submitted.model, Auth.Message.Submitted()).outMessage).toBeUndefined()
    const failed = Auth.update(submitted.model, Auth.Message.Failed({ error: "nope" })).model
    expect(failed.busy).toBe(false)
    expect(Option.getOrThrow(failed.failure)).toBe("nope")
    const signingUp = Auth.update(password, Auth.Message.ChoseMode({ mode: "signup" })).model
    expect(Form.errors(Auth.update(signingUp, Auth.Message.Submitted()).model.displayName)).toEqual(["Enter your name"])
    const named = Auth.update(signingUp, Auth.Message.ChangedDisplayName({ value: " Shane " })).model
    expect(Auth.update(named, Auth.Message.Submitted()).outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "signup", username: "shane", password: " secret ", displayName: "Shane" })
    )
    expect(Form.errors(Auth.update(named, Auth.Message.LeftDisplayName()).model.displayName)).toEqual([])
    expect(Form.errors(Auth.update(named, Auth.Message.LeftPassword()).model.password)).toEqual([])
  })
})

const settingsAfter = (model: Settings.Model, message: Settings.Message) =>
  Settings.update(model, message, defaultPreferences)

const patchFor = (message: Settings.Message) => settingsAfter(Settings.initial, message).outMessage

describe("settings", () => {
  it("emits appearance patches that keep the other appearance fields", () => {
    expect(patchFor(Settings.Message.ChoseLook({ look: "calm" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, look: "calm" } }
    })
    expect(patchFor(Settings.Message.ChosePalette({ palette: "dusk" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, palette: "dusk" } }
    })
    expect(patchFor(Settings.Message.ChoseMode({ mode: "dark" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, mode: "dark" } }
    })
  })

  it("hides amounts and names from agents, or shows them again", () => {
    expect(patchFor(Settings.Message.ChoseHideFromAgents({ on: true }))).toMatchObject({
      patch: { hideFromAgents: true }
    })
  })

  it("requires a token name and only exposes a newly received secret until dismissed", () => {
    const invalid = settingsAfter(Settings.initial, Settings.Message.CreatedToken()).model
    expect(Form.errors(invalid.tokenName)).toEqual(["Name the token after the agent that will use it"])
    const named = settingsAfter(invalid, Settings.Message.ChangedTokenName({ name: " Agent " })).model
    expect(Form.errors(named.tokenName)).toEqual([])
    const long = settingsAfter(Settings.initial, Settings.Message.ChangedTokenName({ name: "a".repeat(81) })).model
    expect(Form.errors(settingsAfter(long, Settings.Message.LeftTokenName()).model.tokenName)).toEqual([
      "Use 80 characters or fewer"
    ])
    const created = settingsAfter(named, Settings.Message.CreatedToken())
    expect(created.outMessage).toMatchObject({ _tag: "CreateToken", name: "Agent" })
    expect(created.model.tokenName).toEqual(Form.blank)
    const received = settingsAfter(created.model, Settings.Message.ReceivedSecret({ secret: "secret" })).model
    expect(Option.getOrThrow(received.secret)).toBe("secret")
    expect(Option.isNone(settingsAfter(received, Settings.Message.DismissedSecret()).model.secret)).toBe(true)
    const id = required(data().profile.tokens[0]).id
    expect(settingsAfter(named, Settings.Message.RevokedToken({ id })).outMessage).toEqual(
      Settings.OutMessage.RevokeToken({ id })
    )
    expect(settingsAfter(named, Settings.Message.PressedLogOut()).outMessage).toEqual(Settings.OutMessage.LogOut())
  })
})

describe("settings props", () => {
  it("the page gets the signed-in person, their preferences, their agent tokens and where the server lives", () => {
    const loaded = data()
    const props = SettingsProps.propsFrom(loaded, Settings.initial, "https://budget.example")

    expect(props.displayName).toBe("Shane")
    expect(props.username).toBe("shane")
    expect(props.preferences).toEqual(loaded.profile.profile.preferences)
    expect(props.tokens.map((token) => token.name)).toEqual(["Claude Code"])
    expect(props.origin).toBe("https://budget.example")
    expect(props.ui).toBe(Settings.initial)
  })
})

describe("sign in modes", () => {
  it("log in and sign up are the two modes, and a second submit while busy changes nothing", () => {
    expect(Schema.is(Auth.Mode)("login")).toBe(true)
    expect(Schema.is(Auth.Mode)("signup")).toBe(true)
    expect(Schema.is(Auth.Mode)("")).toBe(false)

    const filled = [
      Auth.Message.ChangedUsername({ value: "shane" }),
      Auth.Message.ChangedPassword({ value: "pw" })
    ].reduce((model, message) => Auth.update(model, message).model, Auth.initial)
    const busy = Auth.update(filled, Auth.Message.Submitted()).model
    const again = Auth.update(busy, Auth.Message.Submitted())

    expect(again.model).toBe(busy)
    expect(again.outMessage).toBeUndefined()
  })
})
