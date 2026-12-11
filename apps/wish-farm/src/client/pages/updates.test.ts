import { describe, expect, it } from "vitest"
import { TreatShare } from "../../domains/plan/Allocation.ts"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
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

describe("budget settings", () => {
  it("needs a token to connect, then sends it trimmed; refresh and disconnect go straight out", () => {
    const empty = settingsAfter(Settings.initial, Settings.Message.PressedConnectBudget())
    expect(empty.outMessage).toBeUndefined()
    expect(Form.errors(empty.model.budgetToken)).toEqual(["Paste your YNAB token"])
    const typed = settingsAfter(empty.model, Settings.Message.ChangedBudgetToken({ token: " ynab-123 " })).model
    expect(Form.errors(settingsAfter(typed, Settings.Message.LeftBudgetToken()).model.budgetToken)).toEqual([])
    const connecting = settingsAfter(typed, Settings.Message.PressedConnectBudget())
    expect(connecting.outMessage).toEqual(Settings.OutMessage.ConnectBudget({ token: "ynab-123" }))
    expect(connecting.model.budgetToken).toEqual(Form.blank)
    expect(settingsAfter(typed, Settings.Message.PressedRefreshBudget()).outMessage).toEqual(
      Settings.OutMessage.RefreshBudget()
    )
    expect(settingsAfter(typed, Settings.Message.PressedDisconnectBudget()).outMessage).toEqual(
      Settings.OutMessage.DisconnectBudget()
    )
    const greedier = { treatShare: TreatShare.make(70), borrowLimit: dollars(500) }
    expect(settingsAfter(typed, Settings.Message.ChoseAllocation({ allocation: greedier })).outMessage).toEqual(
      Settings.OutMessage.SetAllocation({ allocation: greedier })
    )

    const reported = settingsAfter(
      typed,
      Settings.Message.ReceivedBudgetReport({ text: "Pulled 2 incomes", targets: ["Kayak: clear its target"] })
    ).model

    expect(Option.getOrThrow(reported.budgetReport)).toBe("Pulled 2 incomes")
    expect(reported.budgetTargets).toEqual(["Kayak: clear its target"])
  })

  it("says which Wish Farm targets to set or clear in YNAB, and which wishes and categories don't match", () => {
    const base = { connected: true, incomes: 0, expenses: 0, removed: 0, skipped: [] }
    const nov13 = Day.make("2026-11-13")

    expect(Settings.targetLinesOf(base)).toEqual([])
    expect(
      Settings.targetLinesOf({
        ...base,
        targets: {
          changes: [
            { categoryId: "c1", name: "Tablet", now: null, want: { amount: dollars(2203.1), by: nov13 } },
            {
              categoryId: "c2",
              name: "Sunglasses",
              now: { amount: dollars(587), by: null },
              want: { amount: dollars(622.56), by: nov13 }
            },
            { categoryId: "c3", name: "Savings", now: { amount: dollars(500), by: nov13 }, want: null },
            { categoryId: "c4", name: "Odd", now: null, want: null },
            { categoryId: "c5", name: "Undated", now: null, want: { amount: dollars(5), by: null } }
          ],
          missing: ["Electric board", "Moon"],
          extra: ["kayak - 1200"]
        }
      })
    ).toEqual([
      "Tablet: set its target to $2,203.10 by Fri 13 Nov (it has none)",
      "Sunglasses: set its target to $622.56 by Fri 13 Nov (it has $587)",
      "Savings: clear its target of $500 by Fri 13 Nov",
      "Odd: clear its target",
      "Undated: set its target to $5 (it has none)",
      "No Wish Farm category yet for Electric board, Moon",
      "In Wish Farm but not in the plan: kayak - 1200"
    ])
    expect(Settings.targetLinesOf({ ...base, targets: { changes: [], missing: [], extra: [] } })).toEqual([])
  })

  it("says what a refresh pulled in, removed and couldn't use", () => {
    expect(
      Settings.reportOf({ connected: true, incomes: 2, expenses: 31, removed: 1, skipped: ["Coffee (weekly)"] })
    ).toBe("Pulled 2 incomes and 31 expenses from YNAB, removed 1 that are gone, and skipped Coffee (weekly).")
    expect(Settings.reportOf({ connected: true, incomes: 1, expenses: 1, removed: 0, skipped: [] })).toBe(
      "Pulled 1 income and 1 expense from YNAB."
    )
    expect(Settings.reportOf({ connected: false, incomes: 0, expenses: 0, removed: 0, skipped: [] })).toBe(
      "No budget is connected."
    )
  })
})

describe("settings props", () => {
  it("the page gets the signed-in person, their preferences, their agent tokens and where the server lives", () => {
    const loaded = data()
    const props = SettingsProps.propsFrom(loaded, Settings.initial, "https://wish-farm.example")

    expect(props.displayName).toBe("Shane")
    expect(props.username).toBe("shane")
    expect(props.preferences).toEqual(loaded.profile.profile.preferences)
    expect(props.tokens.map((token) => token.name)).toEqual(["Claude Code"])
    expect(props.origin).toBe("https://wish-farm.example")
    expect(props.ui).toBe(Settings.initial)
    expect(props.budget).toBeNull()
  })
})
