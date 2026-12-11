import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { Clock } from "effect"
import { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import { dollars } from "../../kernel/Money.ts"
import { TreatShare } from "../../domains/plan/Allocation.ts"
import { assert, describe, it } from "@effect/vitest"
import { vi } from "vitest"
import { Effect, Layer, Option } from "effect"
import { OtlpExporter } from "effect/observability"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { ApiTokenId } from "../../kernel/Ids.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { Phone } from "../../../test/phone.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Setup from "../pages/setup/update.ts"
import * as Sample from "../sample/sample.ts"
import { Message } from "./messages.ts"
import { initial } from "./model.ts"
import type { Model, Ready } from "./model.ts"
import { init, update } from "./update.ts"
import type { Return } from "./update.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const notTravelling = Layer.succeed(TimeTravel)(
  TimeTravel.of({ travelling: false, clock: Clock.Clock.defaultValue(), travelTo: () => Effect.void })
)

const clients = Layer.mergeAll(
  notTravelling,
  ApiClient.layer("https://wish-farm.test"),
  AuthClient.layer("https://wish-farm.test"),
  AppVersion.layer("https://wish-farm.test"),
  Phone,
  OtlpExporter.layerFlusher
)

const phone = initial(390, "https://wish-farm.test", false)
const desk = initial(1400, "https://wish-farm.test", false)
const data = Sample.data()

const loadedOn = (model: Model): Model => update(model, Message.Loaded({ data })).model

const sessionOf = (model: Model): Ready => {
  if (model.session._tag !== "Ready") throw new Error(`expected Ready, got ${model.session._tag}`)

  return model.session
}

const names = (result: Return) => (result.commands ?? []).map((command) => command.name)

const run = (model: Model, messages: ReadonlyArray<Message>): Return =>
  messages.reduce<Return>((state, message) => update(state.model, message), { model })

const settingsMessage = (message: Settings.Message) => Message.GotSettings({ message })

const setupMessage = (message: Setup.Message) => Message.GotSetup({ message })

const ynabConnection = {
  source: "ynab" as const,
  planName: "Plan",
  connectedAt: "2026-10-24T00:00:00Z",
  keepInStep: true,
  lastSync: null
}

describe("loading", () => {
  it("starts by loading everything", () => {
    assert.deepStrictEqual(names(init(phone)), ["LoadAll", "ReadTravel"])
    assert.isTrue(update(phone, Message.TravelRead({ travelling: true })).model.travelling)
    const loaded = loadedOn(phone)
    assert.isTrue(update(loaded, Message.ToggledTravel()).model.travelOpen)
    assert.deepStrictEqual(names(update(loaded, Message.ChoseTravel({ to: Day.make("2099-01-01") }))), ["TravelTo"])
    assert.deepStrictEqual(names(update(loaded, Message.PickedTravelDate({ text: "2099-01-01" }))), ["TravelTo"])
    assert.deepStrictEqual(names(update(loaded, Message.PickedTravelDate({ text: "2000-01-01" }))), [])
    assert.deepStrictEqual(names(update(phone, Message.PickedTravelDate({ text: "2099-01-01" }))), [])
  })

  it("opens the plan on a phone and on a desktop", () => {
    assert.strictEqual(sessionOf(loadedOn(phone)).page, "plan")
    assert.strictEqual(sessionOf(loadedOn(desk)).page, "plan")
  })

  it("a reload keeps the page you were on and clears any error", () => {
    const onSettings = update(loadedOn(phone), Message.Navigated({ page: "settings" })).model
    const failed = update(onSettings, Message.Failed({ error: "boom" }))
    assert.deepStrictEqual(names(failed), ["LoadAll"])
    assert.deepStrictEqual(failed.model.notice, Option.some("boom"))

    const reloaded = update(failed.model, Message.Loaded({ data })).model
    assert.strictEqual(sessionOf(reloaded).page, "settings")
    assert.deepStrictEqual(reloaded.notice, Option.none())
  })

  it("a failure before anything loaded shows a notice without reloading", () => {
    const failed = update(phone, Message.Failed({ error: "down" }))
    assert.deepStrictEqual(names(failed), [])
    assert.deepStrictEqual(failed.model.notice, Option.some("down"))
    assert.deepStrictEqual(update(failed.model, Message.DismissedNotice()).model.notice, Option.none())
  })
})

describe("signing in", () => {
  it("shows the sign in form when the server says nobody is signed in", () => {
    const out = update(phone, Message.SignedOut()).model
    assert.strictEqual(out.session._tag, "SignedOut")
  })

  it("submits credentials, then loads everything once signed in", () => {
    const out = update(phone, Message.SignedOut()).model

    const typed = run(out, [
      Message.GotAuth({ message: Auth.Message.ChangedUsername({ value: "shane" }) }),
      Message.GotAuth({ message: Auth.Message.ChangedPassword({ value: "pw" }) })
    ])

    const submitted = update(typed.model, Message.GotAuth({ message: Auth.Message.Submitted() }))
    assert.deepStrictEqual(names(submitted), ["Authenticate"])

    const authenticated = update(submitted.model, Message.Authenticated())
    assert.strictEqual(authenticated.model.session._tag, "Loading")
    assert.deepStrictEqual(names(authenticated), ["LoadAll"])
  })

  it("ignores sign in form messages once signed in", () => {
    const loaded = loadedOn(phone)
    const result = update(loaded, Message.GotAuth({ message: Auth.Message.Submitted() }))
    assert.deepStrictEqual(result.model, loaded)
  })

  it("logging out from settings sends the LogOut command and shows the sign in form after", () => {
    const loggingOut = update(loadedOn(phone), settingsMessage(Settings.Message.PressedLogOut()))
    assert.deepStrictEqual(names(loggingOut), ["LogOut"])
    assert.strictEqual(update(loggingOut.model, Message.SignedOut()).model.session._tag, "SignedOut")
  })
})

describe("wish farm settings", () => {
  it("changing the split shows it straight away, saves it, and reloads the plan once saved", () => {
    const greedier = { treatShare: TreatShare.make(70), borrowLimit: dollars(500) }

    const choosing = update(
      loadedOn(phone),
      settingsMessage(Settings.Message.ChoseAllocation({ allocation: greedier }))
    )

    assert.deepStrictEqual(names(choosing), ["SetAllocation"])
    assert.deepStrictEqual(sessionOf(choosing.model).data.plan.allocation, greedier)
    assert.deepStrictEqual(names(update(choosing.model, Message.PlanChanged())), ["LoadAll"])
  })
})

describe("budget", () => {
  it("connect, refresh and disconnect go to the server; each result updates the connection, says what happened and reloads the plan", () => {
    const loaded = loadedOn(phone)
    const typed = update(loaded, settingsMessage(Settings.Message.ChangedBudgetToken({ token: "ynab-1" }))).model
    const connecting = update(typed, settingsMessage(Settings.Message.PressedConnectBudget()))
    const refreshing = update(loaded, settingsMessage(Settings.Message.PressedRefreshBudget()))
    const disconnecting = update(loaded, settingsMessage(Settings.Message.PressedDisconnectBudget()))
    const refreshed = { connected: true, incomes: 2, expenses: 3, removed: 0, skipped: [] }

    const connection = {
      source: "ynab" as const,
      planName: "PAYEE",
      connectedAt: "2026-10-24T16:00:00.000Z",
      keepInStep: false,
      lastSync: null
    }

    assert.deepStrictEqual(
      [names(connecting), names(refreshing), names(disconnecting)],
      [["ConnectBudget"], ["RefreshBudget"], ["DisconnectBudget"]]
    )
    const connected = update(loaded, Message.BudgetConnected({ connection, refreshed }))
    assert.deepStrictEqual(names(connected), ["LoadAll"])
    assert.deepStrictEqual(sessionOf(connected.model).data.budget, connection)
    assert.deepStrictEqual(
      sessionOf(connected.model).ui.settings.budgetReport,
      Option.some("Pulled 2 incomes and 3 expenses from YNAB.")
    )
    assert.deepStrictEqual(names(update(connected.model, Message.BudgetRefreshed({ refreshed }))), ["LoadAll"])
    const gone = update(connected.model, Message.BudgetDisconnected())
    assert.isNull(sessionOf(gone.model).data.budget)
    assert.deepStrictEqual(names(gone), [])
    assert.deepStrictEqual(
      sessionOf(gone.model).ui.settings.budgetReport,
      Option.some("Disconnected from YNAB. The plan keeps what it last pulled in.")
    )
  })
})

describe("plan", () => {
  it("the plan page keeps its view and month while the app runs", () => {
    const calendar = update(
      loadedOn(phone),
      Message.GotPlan({ message: PlanUi.Message.ChoseView({ view: "calendar" }) })
    )

    assert.deepStrictEqual(names(calendar), [])
    assert.strictEqual(sessionOf(calendar.model).ui.plan.view, "calendar")

    const picked = update(
      calendar.model,
      Message.GotPlan({ message: PlanUi.Message.SelectedDay({ day: Day.make("2026-10-30") }) })
    )

    assert.deepStrictEqual(names(picked), ["RevealDay"])
    assert.strictEqual(
      update(picked.model, Message.GotPlan({ message: PlanUi.Message.Revealed() })).model,
      picked.model
    )
    assert.strictEqual(update(phone, Message.GotPlan({ message: PlanUi.Message.Revealed() })).model, phone)
  })

  it("picking the wish for a tagged purchase sends the pick, then refreshes from the budget", () => {
    const picked = update(
      loadedOn(phone),
      Message.GotPlan({
        message: PlanUi.Message.PickedWish({ lineId: "t-9", wishId: "01900000-0000-7000-8000-a00000000001" })
      })
    )

    assert.deepStrictEqual(names(picked), ["PickPurchase"])
  })
})

describe("settings", () => {
  it("an appearance change shows at once and is saved", () => {
    const changed = update(loadedOn(phone), settingsMessage(Settings.Message.ChoseMode({ mode: "dark" })))
    assert.deepStrictEqual(names(changed), ["SavePreferences"])
    assert.strictEqual(sessionOf(changed.model).data.profile.profile.preferences.appearance.mode, "dark")

    const saved = update(
      changed.model,
      Message.PreferencesSaved({
        preferences: {
          ...data.profile.profile.preferences,
          appearance: { ...data.profile.profile.preferences.appearance, palette: "tide" }
        }
      })
    ).model

    assert.strictEqual(sessionOf(saved).data.profile.profile.preferences.appearance.palette, "tide")
  })

  it("a created token appears in the list with its secret, and a revoked one goes away at once", () => {
    const named = update(loadedOn(phone), settingsMessage(Settings.Message.ChangedTokenName({ name: "Codex" }))).model
    const creating = update(named, settingsMessage(Settings.Message.CreatedToken()))
    assert.deepStrictEqual(names(creating), ["CreateToken"])

    const token = {
      ...required(data.profile.tokens[0]),
      id: ApiTokenId.make("01900000-0000-7000-8000-d00000000002"),
      name: ApiTokenName.make("Codex")
    }

    const created = update(creating.model, Message.TokenCreated({ secret: "s3cret", token })).model
    assert.deepStrictEqual(
      sessionOf(created).data.profile.tokens.map((entry) => entry.name),
      ["Claude Code", "Codex"]
    )
    assert.deepStrictEqual(sessionOf(created).ui.settings.secret, Option.some("s3cret"))

    const revoking = update(created, settingsMessage(Settings.Message.RevokedToken({ id: token.id })))
    assert.deepStrictEqual(names(revoking), ["RevokeToken"])
    assert.deepStrictEqual(
      sessionOf(revoking.model).data.profile.tokens.map((entry) => entry.name),
      ["Claude Code"]
    )
    assert.deepStrictEqual(update(revoking.model, Message.TokenRevoked({ tokenId: token.id })).model, revoking.model)
  })

  it("messages for a page are ignored before anything is loaded", () => {
    assert.deepStrictEqual(update(phone, settingsMessage(Settings.Message.PressedLogOut())).model, phone)
    assert.deepStrictEqual(update(phone, Message.Navigated({ page: "settings" })).model, phone)
    assert.deepStrictEqual(
      update(phone, Message.TokenCreated({ secret: "s", token: required(data.profile.tokens[0]) })).model,
      phone
    )
    assert.deepStrictEqual(
      update(phone, Message.PreferencesSaved({ preferences: data.profile.profile.preferences })).model,
      phone
    )
  })
})

const admin = (model: Model, message: AdminBackup.Message) =>
  update(model, Message.GotSettings({ message: Settings.Message.Admin({ message }) }))

describe("admin backups", () => {
  it("the first load checks admin rights, and an admin's back up, choose and restore each ask for the right work", () => {
    const first = update(phone, Message.Loaded({ data }))
    const again = update(first.model, Message.Loaded({ data }))
    const confirming = admin(first.model, AdminBackup.Message.GotFile({ file: "{}", summary: { tables: 1, rows: 2 } }))

    assert.deepStrictEqual(names(first), ["LoadRewards", "CheckAdmin"])
    assert.deepStrictEqual(names(again), ["LoadRewards"])
    assert.deepStrictEqual(names(admin(first.model, AdminBackup.Message.PressedBackUp())), ["BackUpNow"])
    assert.deepStrictEqual(names(admin(first.model, AdminBackup.Message.PressedRestore())), ["ChooseAdminBackup"])
    assert.deepStrictEqual(names(admin(confirming.model, AdminBackup.Message.ConfirmedRestore())), [
      "RestoreAdminBackup"
    ])
    assert.deepStrictEqual(names(admin(first.model, AdminBackup.Message.GotStatus({ admin: true }))), [])
  })
})

describe("the shell", () => {
  it("tracks the window width, the connection and the page lifecycle", () => {
    const wide = update(phone, Message.Resized({ width: 1400 })).model
    assert.strictEqual(wide.width, 1400)

    const offline = update(loadedOn(phone), Message.ConnectionChanged({ online: false })).model
    assert.isTrue(offline.offline)
    assert.isFalse(update(offline, Message.DismissedOffline()).model.offline)
    assert.isFalse(update(offline, Message.ConnectionChanged({ online: true })).model.offline)

    assert.deepStrictEqual(names(update(phone, Message.Hidden())), ["FlushAndUpdate"])
    assert.deepStrictEqual(names(update(phone, Message.TelemetryFlushed())), [])
    assert.deepStrictEqual(names(update(phone, Message.Resumed())), ["CheckVersion"])
    assert.deepStrictEqual(names(update(loadedOn(phone), Message.Resumed())), ["CheckVersion", "LoadAll"])
    assert.deepStrictEqual(names(update(phone, Message.VersionChecked())), [])
    assert.deepStrictEqual(names(update(loadedOn(phone), Message.Ticked())), ["CheckVersion"])
  })

  it("Demo mode chosen in Settings is remembered in this browser, then hides every amount the app draws", () => {
    const chosen = update(
      loadedOn(phone),
      Message.GotSettings({ message: Settings.Message.ChoseDemoMode({ on: true }) })
    )

    const on = update(chosen.model, Message.DemoModeChanged({ on: true })).model

    assert.deepStrictEqual(names(chosen), ["RememberDemoMode"])
    assert.isFalse(loadedOn(phone).demo)
    assert.isTrue(on.demo)
    assert.isFalse(update(on, Message.DemoModeChanged({ on: false })).model.demo)
    assert.isTrue(initial(390, "https://wish-farm.test", false, true).demo)
  })

  it.effect("a plan page command comes back to the plan page", () =>
    Effect.gen(function* () {
      const picked = update(
        loadedOn(phone),
        Message.GotPlan({ message: PlanUi.Message.SelectedDay({ day: Day.make("2026-10-30") }) })
      )

      vi.stubGlobal("document", { querySelectorAll: () => [] })
      const revealed = yield* required(picked.commands?.[0]).effect
      vi.unstubAllGlobals()
      assert.deepStrictEqual(revealed, Message.GotPlan({ message: PlanUi.Message.Revealed() }))
    }).pipe(Effect.provide(clients))
  )

  it.effect("the commands it issues can run against the phone's services", () =>
    Effect.gen(function* () {
      const flushed = yield* Effect.flatMap(OtlpExporter.Flusher, (flusher) => flusher.flush)
      assert.isUndefined(flushed)
    }).pipe(Effect.provide(clients))
  )
})

const sent = (result: Return) => (result.commands ?? []).map((command) => ({ name: command.name, args: command.args }))

describe("what each change sends", () => {
  it("saving an appearance sends exactly the changed appearance", () => {
    const result = update(loadedOn(phone), settingsMessage(Settings.Message.ChoseMode({ mode: "dark" })))

    assert.deepStrictEqual(sent(result), [
      {
        name: "SavePreferences",
        args: { patch: { appearance: { ...data.profile.profile.preferences.appearance, mode: "dark" } } }
      }
    ])
  })

  it("creating and revoking a token send its name and its id", () => {
    const named = update(loadedOn(phone), settingsMessage(Settings.Message.ChangedTokenName({ name: " Codex " }))).model
    const token = required(data.profile.tokens[0])

    assert.deepStrictEqual(sent(update(named, settingsMessage(Settings.Message.CreatedToken()))), [
      { name: "CreateToken", args: { name: "Codex" } }
    ])
    assert.deepStrictEqual(sent(update(named, settingsMessage(Settings.Message.RevokedToken({ id: token.id })))), [
      { name: "RevokeToken", args: { tokenId: token.id } }
    ])
  })

  it("the setup page edits in place, sends a saved change to the server, and reloads the plan after", () => {
    const opened = update(loadedOn(phone), setupMessage(Setup.Message.OpenedCash())).model
    const typed = update(opened, setupMessage(Setup.Message.Edited({ field: "cash", value: "2500" })))

    assert.deepStrictEqual(sent(typed), [])
    assert.isTrue(Option.isSome(sessionOf(typed.model).ui.setup.editor))
    assert.deepStrictEqual(sent(update(typed.model, setupMessage(Setup.Message.Saved()))), [
      { name: "ChangePlan", args: { request: { _tag: "CountCash", cash: 250000, floor: data.plan.cash?.floor ?? 0 } } }
    ])
    assert.deepStrictEqual(names(update(typed.model, Message.PlanChanged())), ["LoadAll"])
  })

  it("with YNAB connected, opening an expense in setup asks the budget for its categories and hands them to the editor", () => {
    const connected = update(phone, Message.Loaded({ data: { ...data, budget: ynabConnection } })).model
    const opened = update(connected, setupMessage(Setup.Message.OpenedExpense({ id: null })))
    const categories = [{ categoryId: "c-fun", name: "Discretionary" }]
    const loaded = update(opened.model, setupMessage(Setup.Message.GotCategories({ categories }))).model

    assert.deepStrictEqual(names(opened), ["LoadCategories"])
    assert.deepStrictEqual(
      Option.map(sessionOf(loaded).ui.setup.editor, (editor) => (editor._tag === "Expense" ? editor.categories : [])),
      Option.some(categories)
    )
  })

  it("moving between pages and typing in the sign in form send nothing", () => {
    const signedOut = update(phone, Message.SignedOut()).model
    const typed = update(signedOut, Message.GotAuth({ message: Auth.Message.ChangedUsername({ value: "shane" }) }))

    assert.deepStrictEqual(sent(update(loadedOn(phone), Message.Navigated({ page: "settings" }))), [])
    assert.deepStrictEqual(sent(typed), [])
    assert.strictEqual(typed.model.session._tag === "SignedOut" ? typed.model.session.auth.username.value : "", "shane")
  })

  it("submitting the sign in form marks it busy while the credentials are sent", () => {
    const signedOut = update(phone, Message.SignedOut()).model

    const filled = run(signedOut, [
      Message.GotAuth({ message: Auth.Message.ChangedUsername({ value: "shane" }) }),
      Message.GotAuth({ message: Auth.Message.ChangedPassword({ value: "pw" }) })
    ]).model

    const submitted = update(filled, Message.GotAuth({ message: Auth.Message.Submitted() }))

    assert.isTrue(submitted.model.session._tag === "SignedOut" && submitted.model.session.auth.busy)
    assert.deepStrictEqual(sent(submitted), [
      {
        name: "Authenticate",
        args: { _tag: "Submit", mode: "login", username: "shane", password: "pw", displayName: "" }
      }
    ])
  })

  it("loading clears the offline note, and finished background work leaves the model as it was", () => {
    const offline = update(loadedOn(phone), Message.ConnectionChanged({ online: false })).model
    const reloaded = update(offline, Message.Loaded({ data })).model

    assert.isFalse(reloaded.offline)
    assert.strictEqual(update(reloaded, Message.TelemetryFlushed()).model, reloaded)
    assert.strictEqual(update(reloaded, Message.VersionChecked()).model, reloaded)
  })
})

describe("habit rewards", () => {
  it.effect("load with everything else, and when the server can't be reached there are none", () =>
    Effect.gen(function* () {
      const first = update(phone, Message.Loaded({ data }))
      const overview = { unavailable: null, rewards: [] }
      const withRewards = update(first.model, Message.RewardsLoaded({ overview })).model
      const load = first.commands?.find((command) => command.name === "LoadRewards")
      const offline = yield* (load?.effect ?? Effect.die("no command")).pipe(Effect.provide(clients))

      assert.deepStrictEqual(sessionOf(withRewards).ui.rewards, overview)
      assert.deepStrictEqual(offline, Message.RewardsLoaded({ overview: null }))
      assert.strictEqual(update(phone, Message.RewardsLoaded({ overview })).model, phone)
    })
  )
})
