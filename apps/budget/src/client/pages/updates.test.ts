import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import * as Settings from "./settings/update.ts"
import * as SettingsProps from "./settings/props.ts"
import { data } from "../sample/sample.ts"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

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

  it("Demo mode is chosen in Settings and handed to the app, not saved as a preference", () => {
    const chosen = settingsAfter(Settings.initial, Settings.Message.ChoseDemoMode({ on: true }))

    expect(chosen.outMessage).toEqual(Settings.OutMessage.ChoseDemoMode({ on: true }))
    expect(chosen.model).toBe(Settings.initial)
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
