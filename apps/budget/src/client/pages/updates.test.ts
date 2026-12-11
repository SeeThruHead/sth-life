import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import * as Settings from "./settings/update.ts"
import * as SettingsProps from "./settings/props.ts"
import { travelChoices } from "@sth-life/framework/TimeTravelContract.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { data } from "../sample/sample.ts"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const settingsAfter = (model: Settings.Model, message: Settings.Message) =>
  Settings.update(model, message, defaultPreferences)

const patchFor = (message: Settings.Message) => settingsAfter(Settings.initial, message).outMessage

const settingsSteps = (messages: ReadonlyArray<Settings.Message>) =>
  messages.reduce((state: ReturnType<typeof settingsAfter>, message) => settingsAfter(state.model, message), {
    model: Settings.initial
  })

describe("settings", () => {
  it("renames the budget and makes a fresh start with the names typed, and asks for a name first", () => {
    const empty = settingsSteps([Settings.Message.PressedRename(), Settings.Message.PressedFreshStart()])

    const renamed = settingsSteps([
      Settings.Message.ChangedBudgetName({ text: " Household " }),
      Settings.Message.LeftBudgetName(),
      Settings.Message.PressedRename()
    ])

    const fresh = settingsSteps([
      Settings.Message.ChangedFreshName({ text: "Household 2027" }),
      Settings.Message.LeftFreshName(),
      Settings.Message.PressedFreshStart()
    ])

    expect([empty.model.budgetName._tag, empty.model.freshName._tag]).toEqual(["Invalid", "Invalid"])
    expect(empty.outMessage).toBeUndefined()
    expect(renamed.outMessage).toEqual(Settings.OutMessage.RenameBudget({ name: BudgetName.make("Household") }))
    expect(renamed.model.budgetName.value).toBe("")
    expect(fresh.outMessage).toEqual(Settings.OutMessage.CopyBudget({ name: BudgetName.make("Household 2027") }))
  })

  it("deletes the budget only once it is confirmed", () => {
    const asked = settingsAfter(Settings.initial, Settings.Message.PressedDelete())
    const kept = settingsAfter(asked.model, Settings.Message.CancelledDelete())
    const deleted = settingsAfter(asked.model, Settings.Message.ConfirmedDelete())

    expect([asked.model.deleting, asked.outMessage]).toEqual([true, undefined])
    expect([kept.model.deleting, kept.outMessage]).toEqual([false, undefined])
    expect([deleted.model.deleting, deleted.outMessage]).toEqual([false, Settings.OutMessage.DeleteBudget()])
  })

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

  it("the default for new transactions is handed to the app to set on the budget", () => {
    const chosen = settingsAfter(Settings.initial, Settings.Message.ChoseEnteredCleared({ on: false }))

    expect(chosen.outMessage).toEqual(Settings.OutMessage.SetEnteredCleared({ cleared: false }))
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
    expect(props.travelDay).toBeNull()
  })

  it("shows the travelled day only while the suite is time travelling", () => {
    const loaded = data()
    const travelling = SettingsProps.propsFrom(loaded, Settings.initial, "https://budget.example", false, true)

    expect(travelling.travelDay).toBe(Option.getOrThrow(loaded.budget).today)
  })
})

const withKeys = (keys: Readonly<Record<string, ReadonlyArray<string>>>) => {
  const loaded = data()

  return {
    ...loaded,
    profile: {
      ...loaded.profile,
      profile: { ...loaded.profile.profile, preferences: { ...loaded.profile.profile.preferences, keys } }
    }
  }
}

describe("keyboard settings", () => {
  it("each command is listed with its keys as the platform writes them, what was changed, and any clash", () => {
    const plain = SettingsProps.propsFrom(data(), Settings.initial, "https://budget.example", false, false, true)

    const clashing = SettingsProps.propsFrom(
      withKeys({ undo: ["Ctrl+a n"], "go.settings": [], gone: ["Ctrl+a g w"] }),
      Settings.initial,
      "https://budget.example"
    )

    expect(plain.keyboard.commands[0]).toEqual({
      id: "undo",
      title: "Undo",
      group: "Edit",
      keys: ["Mod+z"],
      shown: "⌘Z",
      changed: false
    })
    expect(plain.keyboard.conflicts).toEqual([])
    expect(clashing.keyboard.commands.find((row) => row.id === "undo")).toMatchObject({
      shown: "Ctrl+A N",
      changed: true
    })
    expect(clashing.keyboard.commands.find((row) => row.id === "go.settings")).toMatchObject({
      shown: "",
      changed: true
    })
    expect(clashing.keyboard.conflicts).toEqual(["Ctrl+A N is used by Undo and New transaction"])
  })

  it("keys are changed through a checked field, cancelled, reset one at a time or all at once", () => {
    const preferences = withKeys({ redo: ["Ctrl+y"] }).profile.profile.preferences
    const step = (model: Settings.Model, message: Settings.Message) => Settings.update(model, message, preferences)
    const editing = step(Settings.initial, Settings.Message.EditedKeys({ id: "undo", keys: ["Mod+z"] })).model

    const wrong = step(
      step(editing, Settings.Message.ChangedKeys({ text: "Command+z" })).model,
      Settings.Message.LeftKeys()
    )

    const refused = step(wrong.model, Settings.Message.SavedKeys())
    const fixed = step(refused.model, Settings.Message.ChangedKeys({ text: "Ctrl+u, Ctrl+a u" })).model

    expect(editing.keysFor).toBe("undo")
    expect(Form.errors(wrong.model.keys)).toEqual(["Write keys like Mod+z or Ctrl+a g w, with a comma between each"])
    expect(refused.outMessage).toBeUndefined()
    expect(step(fixed, Settings.Message.SavedKeys())).toEqual({
      model: Settings.initial,
      outMessage: Settings.OutMessage.UpdatePreferences({
        patch: { keys: { redo: ["Ctrl+y"], undo: ["Ctrl+u", "Ctrl+a u"] } }
      })
    })
    expect(step(Settings.initial, Settings.Message.SavedKeys())).toEqual({ model: Settings.initial })
    expect(step(editing, Settings.Message.CancelledKeys()).model).toEqual(Settings.initial)
    expect(step(editing, Settings.Message.ResetKeys({ id: "redo" })).outMessage).toEqual(
      Settings.OutMessage.UpdatePreferences({ patch: { keys: {} } })
    )
    expect(step(editing, Settings.Message.ResetAllKeys())).toEqual({
      model: Settings.initial,
      outMessage: Settings.OutMessage.UpdatePreferences({ patch: { keys: {} } })
    })
  })
})

describe("time travel choices", () => {
  it("offers a day, a week, the end of the month and the next month, without the month's end on its last day", () => {
    const middle = travelChoices(Day.make("2026-11-15")).map((choice) => [choice.label, choice.to])
    const last = travelChoices(Day.make("2026-11-30")).map((choice) => choice.label)

    expect(middle).toEqual([
      ["A day", "2026-11-16"],
      ["A week", "2026-11-22"],
      ["End of the month", "2026-11-30"],
      ["Next month", "2026-12-01"]
    ])
    expect(last).toEqual(["A day", "A week", "Next month"])
  })
})
