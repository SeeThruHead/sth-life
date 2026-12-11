import { dollars } from "../../kernel/Money.ts"
import { Memo } from "../../domains/transactions/Transaction.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { OtlpExporter } from "effect/observability"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { ApiTokenId, BudgetId } from "../../kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { Phone } from "../../../test/phone.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as AccountUi from "../pages/account/update.ts"
import * as Editor from "../pages/account/editor.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import * as BalancesUi from "../pages/balances/update.ts"
import * as SpendingUi from "../pages/spending/update.ts"
import * as NetWorthUi from "../pages/networth/update.ts"
import * as IncomeExpenseUi from "../pages/reports/update.ts"
import * as ShellUi from "../pages/shell/update.ts"
import * as Start from "../pages/start/update.ts"
import * as EntryUi from "../pages/entry/update.ts"
import * as SamplePayees from "../sample/payees.ts"
import * as Sample from "../sample/sample.ts"
import * as SampleAccounts from "../sample/accounts.ts"
import { Message } from "./messages.ts"
import { initial, savingIn } from "./model.ts"
import type { Model, Ready } from "./model.ts"
import { init, update } from "./update.ts"
import type { Return } from "./update.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const clients = Layer.mergeAll(
  ApiClient.layer("https://budget.test"),
  AuthClient.layer("https://budget.test"),
  AppVersion.layer("https://budget.test"),
  Phone,
  OtlpExporter.layerFlusher
)

const phone = initial(390, "https://budget.test", false)
const desk = initial(1400, "https://budget.test", false)
const data = Sample.data()

const loadedOn = (model: Model): Model => update(model, Message.Loaded({ data })).model

const sessionOf = (model: Model): Ready => {
  if (model.session._tag !== "Ready") throw new Error(`expected Ready, got ${model.session._tag}`)

  return model.session
}

const keyed = (command: string) => Message.Keyed({ pending: [], command })

const names = (result: Return) => (result.commands ?? []).map((command) => command.name)

const run = (model: Model, messages: ReadonlyArray<Message>): Return =>
  messages.reduce<Return>((state, message) => update(state.model, message), { model })

const settingsMessage = (message: Settings.Message) => Message.GotSettings({ message })

describe("loading", () => {
  it("starts by loading everything", () => {
    assert.deepStrictEqual(names(init(phone)), ["LoadAll", "ReadTravel"])
  })

  it("remembers whether the suite is time travelling, and a chosen day travels there", () => {
    const travelling = update(loadedOn(phone), Message.TravelRead({ travelling: true }))

    const chosen = update(
      travelling.model,
      settingsMessage(Settings.Message.ChoseTravelDay({ to: Day.make("2026-11-30") }))
    )

    assert.isTrue(travelling.model.travelling)
    assert.deepStrictEqual(names(chosen), ["TravelTo"])
    const opened = update(travelling.model, Message.ToggledTravel())
    assert.isTrue(opened.model.travelOpen)
    assert.deepStrictEqual(names(update(opened.model, Message.ChoseTravel({ to: Day.make("2026-11-30") }))), [
      "TravelTo"
    ])
    assert.deepStrictEqual(names(update(opened.model, Message.PickedTravelDate({ text: "2099-01-01" }))), ["TravelTo"])
    assert.deepStrictEqual(names(update(opened.model, Message.PickedTravelDate({ text: "2000-01-01" }))), [])
    assert.deepStrictEqual(names(update(phone, Message.PickedTravelDate({ text: "2099-01-01" }))), [])
  })

  it("opens the budget on a phone and on a desktop", () => {
    assert.deepStrictEqual(sessionOf(loadedOn(phone)).at, { _tag: "Budget" })
    assert.deepStrictEqual(sessionOf(loadedOn(desk)).at, { _tag: "Budget" })
  })

  it("a reload keeps the page you were on and the error it followed, until it is dismissed", () => {
    const onSettings = update(loadedOn(phone), Message.Navigated({ destination: { _tag: "Settings" } })).model
    const failed = update(onSettings, Message.Failed({ error: "boom" }))
    assert.deepStrictEqual(names(failed), ["LoadAll"])
    assert.deepStrictEqual(failed.model.notice, Option.some("boom"))

    const reloaded = update(failed.model, Message.Loaded({ data })).model
    assert.deepStrictEqual(sessionOf(reloaded).at, { _tag: "Settings" })
    assert.deepStrictEqual(reloaded.notice, Option.some("boom"))
    assert.deepStrictEqual(update(reloaded, Message.DismissedNotice()).model.notice, Option.none())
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
    assert.deepStrictEqual(update(phone, Message.Navigated({ destination: { _tag: "Settings" } })).model, phone)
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

    assert.deepStrictEqual(names(first), ["CheckAdmin"])
    assert.deepStrictEqual(names(again), [])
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
  })

  it("the default for new transactions shows at once and is set on the budget for the month on screen", () => {
    const chosen = update(loadedOn(phone), settingsMessage(Settings.Message.ChoseEnteredCleared({ on: false })))
    const budget = Option.getOrUndefined(sessionOf(chosen.model).data.budget)

    assert.deepStrictEqual(names(chosen), ["SetEnteredCleared"])
    assert.isFalse(budget?.enteredCleared)
  })

  it("quick entry opens from the tab bar and what it hands back becomes the commands that record, pin and fetch", () => {
    const loaded = loadedOn(phone)
    const opened = update(loaded, Message.OpenedEntry())
    const loblaws = required(SamplePayees.payees.find((payee) => payee.name === "Loblaws")).id

    const pinned = run(opened.model, [
      toEntry(EntryUi.Message.ToggledEditing()),
      toEntry(EntryUi.Message.Pinned({ payeeId: loblaws }))
    ])

    const unpinned = update(opened.model, toEntry(EntryUi.Message.Unpinned({ payeeId: loblaws })))

    const iconed = run(opened.model, [
      toEntry(EntryUi.Message.EditedIcon({ payeeId: loblaws })),
      toEntry(EntryUi.Message.UsedEmoji({ emoji: "🛒" }))
    ])

    const found = update(opened.model, toEntry(EntryUi.Message.FoundIcons()))

    const saved = run(opened.model, [
      toEntry(EntryUi.Message.Chose({ payeeId: loblaws })),
      toEntry(EntryUi.Message.TypedAmount({ text: "12" })),
      toEntry(EntryUi.Message.Saved())
    ])

    const closed = update(opened.model, toEntry(EntryUi.Message.Closed()))
    const typed = update(opened.model, toEntry(EntryUi.Message.Searched({ text: "lob" })))

    assert.isTrue(Option.isSome(sessionOf(opened.model).ui.entry))
    assert.deepStrictEqual([pinned, unpinned, iconed, found, saved].map(names), [
      ["PinPayee"],
      ["UnpinPayee"],
      ["SetPayeeIcon"],
      ["FetchSiteIcons"],
      ["RecordEntry"]
    ])

    const known = run(opened.model, [
      toEntry(
        EntryUi.Message.Chose({
          payeeId: required(SamplePayees.payees.find((payee) => payee.name === "Canadian Tire")).id
        })
      ),
      toEntry(EntryUi.Message.TypedAmount({ text: "12" })),
      toEntry(EntryUi.Message.ChoseCategory({ key: "ready" })),
      toEntry(EntryUi.Message.Saved())
    ])

    const unknown = run(opened.model, [
      toEntry(EntryUi.Message.Searched({ text: "Corner Bakery" })),
      toEntry(EntryUi.Message.ChoseTyped()),
      toEntry(EntryUi.Message.TypedAmount({ text: "4" })),
      toEntry(EntryUi.Message.ChoseCategory({ key: "ready" })),
      toEntry(EntryUi.Message.Saved())
    ])

    assert.deepStrictEqual([names(known), names(unknown)], [["FetchSiteIcons", "RecordEntry"], ["RecordEntry"]])
    assert.isTrue(savingIn(sessionOf(saved.model).ui))
    assert.isTrue(Option.isNone(sessionOf(closed.model).ui.entry))
    assert.deepStrictEqual(names(typed), [])
    assert.deepStrictEqual(update(loaded, toEntry(EntryUi.Message.Closed())).model, loaded)
    assert.deepStrictEqual(update(loaded, Message.IconsAsked()).model, loaded)
    const savings = required(Sample.budget.accounts[1]).id

    const fromRegister = run(loaded, [
      Message.Navigated({ destination: { _tag: "Account", accountId: savings } }),
      Message.OpenedEntry(),
      toEntry(EntryUi.Message.Searched({ text: "Corner Bakery" })),
      toEntry(EntryUi.Message.ChoseTyped()),
      toEntry(EntryUi.Message.TypedAmount({ text: "4" })),
      toEntry(EntryUi.Message.ChoseCategory({ key: "ready" })),
      toEntry(EntryUi.Message.Saved())
    ])

    assert.deepStrictEqual(sent(fromRegister).at(-1)?.args, { ...sent(fromRegister).at(-1)?.args, accountId: savings })
  })

  it("Demo mode chosen in Settings is remembered in this browser, then hides every amount the app draws", () => {
    const chosen = update(loadedOn(phone), settingsMessage(Settings.Message.ChoseDemoMode({ on: true })))
    const on = update(chosen.model, Message.DemoModeChanged({ on: true })).model

    assert.deepStrictEqual(names(chosen), ["RememberDemoMode"])
    assert.isFalse(loadedOn(phone).demo)
    assert.isTrue(on.demo)
    assert.isFalse(update(on, Message.DemoModeChanged({ on: false })).model.demo)
    assert.isTrue(initial(390, "https://budget.test", false, true).demo)
  })

  it.effect("the commands it issues can run against the phone's services", () =>
    Effect.gen(function* () {
      const flushed = yield* Effect.flatMap(OtlpExporter.Flusher, (flusher) => flusher.flush)
      assert.isUndefined(flushed)
    }).pipe(Effect.provide(clients))
  )
})

const toEntry = (message: EntryUi.Message) => Message.GotEntry({ message })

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

  it("moving between pages and typing in the sign in form send nothing", () => {
    const signedOut = update(phone, Message.SignedOut()).model
    const typed = update(signedOut, Message.GotAuth({ message: Auth.Message.ChangedUsername({ value: "shane" }) }))

    assert.deepStrictEqual(sent(update(loadedOn(phone), Message.Navigated({ destination: { _tag: "Settings" } }))), [])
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

const settingsUi = (model: Model) => sessionOf(model).ui.settings

describe("the YNAB copy in settings", () => {
  const onSettings = run(loadedOn(phone), [Message.Navigated({ destination: { _tag: "Settings" } })]).model

  it("asks for a token before connecting, then connects and waits for YNAB's answer", () => {
    const empty = update(onSettings, settingsMessage(Settings.Message.PressedConnectYnab()))

    const typed = run(onSettings, [
      settingsMessage(Settings.Message.ChangedYnabToken({ token: " secret " })),
      settingsMessage(Settings.Message.LeftYnabToken())
    ])

    const connecting = update(typed.model, settingsMessage(Settings.Message.PressedConnectYnab()))

    assert.deepStrictEqual(names(empty), [])
    assert.strictEqual(settingsUi(empty.model).ynabToken._tag, "Invalid")
    assert.deepStrictEqual(names(connecting), ["ConnectYnab"])
    assert.isTrue(settingsUi(connecting.model).ynabWorking)
    assert.strictEqual(settingsUi(connecting.model).ynabToken.value, "")
  })

  it("starts the copy and syncs it on demand", () => {
    const started = update(onSettings, settingsMessage(Settings.Message.PressedStartCopy()))
    const synced = update(onSettings, settingsMessage(Settings.Message.PressedSyncNow()))

    assert.deepStrictEqual([names(started), names(synced)], [["StartYnabCopy"], ["SyncFromYnab"]])
    assert.isTrue(settingsUi(synced.model).ynabWorking)
  })

  it("shows what YNAB answered and stops waiting, or stops waiting when it failed", () => {
    const working = update(onSettings, settingsMessage(Settings.Message.PressedSyncNow())).model
    const answered = update(working, Message.YnabLoaded({ ynab: Sample.drifting })).model
    const failed = update(working, Message.Failed({ error: "YNAB is down" })).model

    assert.deepStrictEqual(sessionOf(answered).data.ynab, Sample.drifting)
    assert.isFalse(settingsUi(answered).ynabWorking)
    assert.isFalse(settingsUi(failed).ynabWorking)
    assert.deepStrictEqual(failed.notice, Option.some("YNAB is down"))
  })
})

const budgetOf = (model: Model) => Option.getOrThrow(sessionOf(model).data.budget)

const start = (message: Start.Message) => (model: Model) => update(model, Message.GotStart({ message }))

describe("the live budget", () => {
  const unstarted = update(phone, Message.Loaded({ data: Sample.data(undefined, Sample.copying, Option.none()) })).model
  const started = loadedOn(phone)

  it("a new account names its budget, and the read budget replaces the start page", () => {
    const typed = update(unstarted, Message.GotStart({ message: Start.Message.ChangedName({ name: "Household" }) }))
    const created = update(typed.model, Message.GotStart({ message: Start.Message.Submitted() }))
    const read = update(created.model, Message.BudgetRead({ budget: Option.some(Sample.budget) }))

    assert.deepStrictEqual(names(typed), [])
    assert.deepStrictEqual(names(created), ["CreateBudget"])
    assert.isTrue(sessionOf(created.model).ui.start.creating)
    assert.deepStrictEqual(sessionOf(read.model).data.budget, Option.some(Sample.budget))
    assert.isFalse(sessionOf(read.model).ui.start.creating)
  })

  it("a new account can copy YNAB from the start page, and the answer settles it", () => {
    const typed = start(Start.Message.ChangedYnabToken({ token: "token" }))(unstarted)
    const connecting = start(Start.Message.PressedConnectYnab())(typed.model)
    const copying = start(Start.Message.PressedStartCopy())(connecting.model)
    const answered = update(copying.model, Message.YnabLoaded({ ynab: Sample.copying }))
    const failed = update(copying.model, Message.Failed({ error: "YNAB is down" }))

    assert.deepStrictEqual(names(connecting), ["ConnectYnab"])
    assert.deepStrictEqual(names(copying), ["StartYnabCopy"])
    assert.isTrue(sessionOf(copying.model).ui.start.ynabWorking)
    assert.isFalse(sessionOf(answered.model).ui.start.ynabWorking)
    assert.isFalse(sessionOf(failed.model).ui.start.ynabWorking)
  })

  it("switching or adding a budget goes back to the budget and loads it; Settings renames, copies and deletes it", () => {
    const onAccount = update(started, Message.Navigated({ destination: { _tag: "Settings" } })).model
    const shell = (message: ShellUi.Message) => update(onAccount, Message.GotShell({ message }))

    const settings = (messages: ReadonlyArray<Settings.Message>) =>
      messages.reduce(
        (state: ReturnType<typeof update>, message) => update(state.model, Message.GotSettings({ message })),
        { model: onAccount, commands: [] }
      )

    const side = BudgetId.make("01900000-0000-7000-8000-e00000000002")

    const switched = shell(ShellUi.Message.ChoseBudget({ budgetId: side }))
    const added = shell(ShellUi.Message.PressedNewBudget())

    const renamed = settings([
      Settings.Message.ChangedBudgetName({ text: "Household" }),
      Settings.Message.PressedRename()
    ])

    const copied = settings([
      Settings.Message.ChangedFreshName({ text: "Household 2027" }),
      Settings.Message.PressedFreshStart()
    ])

    const deleted = settings([Settings.Message.PressedDelete(), Settings.Message.ConfirmedDelete()])

    assert.deepStrictEqual(names(switched), ["OpenBudget"])
    assert.deepStrictEqual(sessionOf(switched.model).at, { _tag: "Budget" })
    assert.deepStrictEqual(names(added), ["NewBudget"])
    assert.deepStrictEqual(names(renamed), ["RenameBudget"])
    assert.deepStrictEqual(sessionOf(renamed.model).at, { _tag: "Settings" })
    assert.deepStrictEqual(names(copied), ["CopyBudget"])
    assert.deepStrictEqual(sessionOf(copied.model).at, { _tag: "Budget" })
    assert.deepStrictEqual(names(deleted), ["DeleteBudget"])
    assert.deepStrictEqual(sessionOf(deleted.model).at, { _tag: "Budget" })
  })

  it("reads the shown month again whenever the store changes", () => {
    assert.deepStrictEqual(names(update(started, Message.StoreChanged())), ["ReadBudget"])
    assert.deepStrictEqual(names(update(phone, Message.StoreChanged())), [])
  })

  it("the reports keep the account choices made on them", () => {
    const hidden = update(
      started,
      Message.GotBalances({ message: BalancesUi.Message.ToggledAccount({ key: "savings" }) })
    )

    assert.deepStrictEqual(sessionOf(hidden.model).ui.balances.hidden, ["savings"])

    const spending = run(started, [
      Message.ChoseReport({ report: "spending" }),
      Message.GotSpending({ message: SpendingUi.Message.Showed({ view: "bars" }) })
    ])

    assert.deepStrictEqual(
      [sessionOf(spending.model).ui.report, sessionOf(spending.model).ui.spending.view],
      ["spending", "bars"]
    )

    const collapsed = update(
      started,
      Message.GotIncomeExpense({ message: IncomeExpenseUi.Message.Toggled({ key: "bills" }) })
    )

    assert.deepStrictEqual(sessionOf(collapsed.model).ui.incomeExpense.collapsed, ["bills"])
    const netWorth = update(started, Message.GotNetWorth({ message: NetWorthUi.Message.Flipped() }))
    assert.notDeepEqual(sessionOf(netWorth.model).ui.netWorth, sessionOf(started).ui.netWorth)
  })

  it("the shell moves between places and opens an account", () => {
    const toAccount = update(
      started,
      Message.GotShell({ message: ShellUi.Message.Chose({ destination: { _tag: "AccountList" } }) })
    )

    const adding = run(started, [
      Message.GotShell({ message: ShellUi.Message.OpenedAddAccount() }),
      Message.GotShell({ message: ShellUi.Message.ChangedName({ text: "Chequing" }) })
    ])

    const unbalanced = update(adding.model, Message.GotShell({ message: ShellUi.Message.SubmittedAccount() }))

    const balanced = update(
      adding.model,
      Message.GotShell({ message: ShellUi.Message.ChangedBalance({ text: "2450" }) })
    )

    const added = update(balanced.model, Message.GotShell({ message: ShellUi.Message.SubmittedAccount() }))

    assert.deepStrictEqual(sessionOf(toAccount.model).at, { _tag: "AccountList" })
    assert.deepStrictEqual(names(adding), [])
    assert.deepStrictEqual(names(unbalanced), [])
    assert.deepStrictEqual(names(added), ["OpenAccount"])
  })

  it("the command palette opens, narrows as it's typed into, moves within its matches and runs one or closes", () => {
    const opened = update(started, keyed("palette")).model
    const typed = update(opened, Message.TypedPalette({ text: "net" })).model
    const down = update(typed, Message.MovedPalette({ step: 1 })).model
    const past = update(down, Message.MovedPalette({ step: 50 })).model
    const ran = update(typed, Message.ChosePalette({ index: 0 }))
    const account = required(Sample.budget.accounts.find((entry) => !entry.closed))

    const toAccount = update(
      update(opened, Message.TypedPalette({ text: `open ${account.name}` })).model,
      Message.ChosePalette({ index: 0 })
    )

    assert.deepStrictEqual(opened.palette, { query: "", at: 0 })
    assert.deepStrictEqual(typed.palette, { query: "net", at: 0 })
    assert.strictEqual(down.palette?.at, 1)
    assert.isAtLeast(past.palette?.at ?? 0, 1)
    assert.strictEqual(update(past, Message.MovedPalette({ step: -50 })).model.palette?.at, 0)
    assert.isNull(ran.model.palette)
    assert.strictEqual(sessionOf(ran.model).ui.report, "netWorth")
    assert.deepStrictEqual(sessionOf(toAccount.model).at, { _tag: "Account", accountId: account.id })
    assert.isNull(update(opened, Message.ChosePalette({ index: 999 })).model.palette)
    assert.isNull(update(opened, Message.ClosedPalette()).model.palette)
    assert.deepStrictEqual(update(started, Message.TypedPalette({ text: "x" })).model, started)
    assert.deepStrictEqual(update(phone, keyed("palette")).model.palette, { query: "", at: 0 })
    const helping = update(started, keyed("help")).model
    assert.isTrue(helping.help)
    assert.isFalse(update(helping, keyed("help")).model.help)
    assert.isFalse(update(helping, Message.ClosedHelp()).model.help)
  })

  it("a leader waits with what was pressed, and each command goes where it says or starts a transaction", () => {
    const waiting = update(started, Message.Keyed({ pending: ["Ctrl+a"], command: null }))
    const at = (command: string) => sessionOf(update(waiting.model, keyed(command)).model)
    const fromBudget = update(started, keyed("new-transaction"))
    const account = { _tag: "Account" as const, accountId: required(Sample.budget.accounts[0]).id }

    const fromAccount = update(
      update(started, Message.Navigated({ destination: account })).model,
      keyed("new-transaction")
    )

    assert.deepStrictEqual(waiting.model.keyPending, ["Ctrl+a"])
    assert.deepStrictEqual(update(waiting.model, keyed("go.budget")).model.keyPending, [])
    assert.deepStrictEqual(at("go.budget").at, { _tag: "Budget" })
    assert.deepStrictEqual(at("go.accounts").at, { _tag: "Accounts" })
    assert.deepStrictEqual(at("go.reports").at, { _tag: "Reports" })
    assert.deepStrictEqual([at("go.net-worth").at, at("go.net-worth").ui.report], [{ _tag: "Reports" }, "netWorth"])
    assert.strictEqual(at("go.spending").ui.report, "spending")
    assert.strictEqual(at("go.income-expense").ui.report, "incomeExpense")
    assert.deepStrictEqual(at("go.settings").at, { _tag: "Settings" })
    assert.deepStrictEqual(at("unknown"), sessionOf(waiting.model))
    assert.deepStrictEqual(sessionOf(fromBudget.model).at, { _tag: "Accounts" })
    assert.isTrue(Option.isSome(sessionOf(fromBudget.model).ui.account.editing))
    assert.deepStrictEqual(sessionOf(fromAccount.model).at, account)
    assert.isTrue(Option.isSome(sessionOf(fromAccount.model).ui.account.editing))

    const panes = ["pane.left", "pane.right", "pane.down", "pane.up"].map((command) =>
      names(update(started, keyed(command)))
    )

    const rows = ["item.next", "item.previous", "item.first", "item.last", "item.open"].map((command) =>
      names(update(started, keyed(command)))
    )

    assert.deepStrictEqual(panes, [["MovePane"], ["MovePane"], ["MovePane"], ["MovePane"]])
    assert.deepStrictEqual(rows, [["MoveItem"], ["MoveItem"], ["MoveItem"], ["MoveItem"], ["OpenItem"]])
    assert.deepStrictEqual(update(started, Message.Focused()).model, started)
    const fromList = sessionOf(update(update(started, keyed("go.accounts")).model, keyed("new-transaction")).model)
    assert.deepStrictEqual(fromList.at, { _tag: "Accounts" })
    assert.isTrue(Option.isSome(fromList.ui.account.editing))
  })

  it("Cmd+Z, Cmd+Shift+Z and the Undo and Redo buttons step through the history, and each change brings back where it stands", () => {
    const account = { _tag: "Account" as const, accountId: required(Sample.budget.accounts[0]).id }
    const inRegister = update(started, Message.Navigated({ destination: account })).model

    const changed = update(
      started,
      Message.Changed({ budget: Option.some(Sample.budget), history: { canUndo: true, canRedo: false } })
    )

    assert.deepStrictEqual(names(update(started, keyed("undo"))), ["Undo"])
    assert.deepStrictEqual(names(update(started, keyed("redo"))), ["Redo"])
    assert.deepStrictEqual(names(update(phone, keyed("undo"))), [])
    assert.deepStrictEqual(names(update(started, Message.GotBudget({ message: BudgetUi.Message.PressedRedo() }))), [
      "Redo"
    ])
    assert.deepStrictEqual(
      names(update(inRegister, Message.GotAccount({ message: AccountUi.Message.PressedUndo() }))),
      ["Undo"]
    )
    assert.deepStrictEqual(
      names(update(inRegister, Message.GotAccount({ message: AccountUi.Message.PressedRedo() }))),
      ["Redo"]
    )
    assert.deepStrictEqual(changed.model.history, { canUndo: true, canRedo: false })
    assert.deepStrictEqual(sessionOf(changed.model).data.budget, Option.some(Sample.budget))
    assert.deepStrictEqual(
      update(phone, Message.Changed({ budget: Option.none(), history: { canUndo: false, canRedo: true } })).model
        .history,
      {
        canUndo: false,
        canRedo: true
      }
    )
  })

  it("stepping the month reads the next one, categories are added, assigned, renamed and hidden, and the other actions aren't connected yet", () => {
    const stepped = update(started, Message.GotBudget({ message: BudgetUi.Message.SteppedMonth({ step: 1 }) }))
    const undone = update(started, Message.GotBudget({ message: BudgetUi.Message.PressedUndo() }))
    const looked = update(started, Message.GotBudget({ message: BudgetUi.Message.ToggledBreakdown() }))

    const noted = run(
      started,
      [
        BudgetUi.Message.CheckedRow({ categoryId: required(Sample.budget.groups[0]?.categories[0]).id }),
        BudgetUi.Message.ToggledSection({ section: "notes" }),
        BudgetUi.Message.TypedNote({ text: "Mom" }),
        BudgetUi.Message.LeftNote()
      ].map((message) => Message.GotBudget({ message }))
    )

    assert.deepStrictEqual(names(stepped), ["ReadBudget"])
    assert.deepStrictEqual(names(undone), ["Undo"])
    assert.deepStrictEqual(names(noted), ["NotYet"])
    const groupId = required(Sample.budget.groups[0]).id

    const grouped = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.StartedAddingGroup() }),
      Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "Pets" }) }),
      Message.GotBudget({ message: BudgetUi.Message.Saved() })
    ])

    const categorized = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.StartedAdding({ groupId }) }),
      Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "Vet" }) }),
      Message.GotBudget({ message: BudgetUi.Message.Saved() })
    ])

    assert.deepStrictEqual([names(grouped), names(categorized)], [["AddGroup"], ["AddCategory"]])
    const categoryId = required(required(Sample.budget.groups[0]).categories[0]).id

    const assigned = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.StartedAssigning({ categoryId }) }),
      Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "400" }) }),
      Message.GotBudget({ message: BudgetUi.Message.Saved() })
    ])

    assert.deepStrictEqual(names(assigned), ["Assign"])

    const renamedCategory = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.StartedRenaming({ categoryId }) }),
      Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "Rent" }) }),
      Message.GotBudget({ message: BudgetUi.Message.Saved() })
    ])

    const hiddenCategory = update(started, Message.GotBudget({ message: BudgetUi.Message.PressedHide({ categoryId }) }))
    assert.deepStrictEqual([names(renamedCategory), names(hiddenCategory)], [["RenameCategory"], ["SetCategoryHidden"]])

    const movedOut = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.ShowedMoveMoney({ categoryId }) }),
      Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "5" }) }),
      Message.GotBudget({ message: BudgetUi.Message.Saved() })
    ])

    assert.deepStrictEqual(names(movedOut), ["MoveMoney"])

    const coveredAll = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.PressedCoverAll() }),
      Message.GotBudget({ message: BudgetUi.Message.Covered() })
    ])

    assert.isTrue(names(coveredAll).length > 1)
    assert.isTrue(names(coveredAll).every((name) => name === "MoveMoney"))
    assert.deepStrictEqual(
      names(
        update(
          started,
          Message.GotBudget({ message: BudgetUi.Message.PressedAutoAssign({ kind: "resetAssigned", scope: "all" }) })
        )
      ),
      ["AutoAssign"]
    )

    const targeted = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.ClickedRow({ categoryId }) }),
      Message.GotBudget({ message: BudgetUi.Message.DeletedTarget() })
    ])

    assert.deepStrictEqual(names(targeted), ["SetTarget"])

    const snoozed = run(started, [
      Message.GotBudget({ message: BudgetUi.Message.ClickedRow({ categoryId }) }),
      Message.GotBudget({ message: BudgetUi.Message.PressedSnooze() })
    ])

    assert.deepStrictEqual(names(snoozed), ["SnoozeTarget"])
    assert.deepStrictEqual(names(looked), [])
    assert.strictEqual(budgetOf(looked.model).month.month, Sample.budget.month.month)
    assert.deepStrictEqual(
      update(unstarted, Message.GotBudget({ message: BudgetUi.Message.ToggledBreakdown() })).model,
      unstarted
    )
  })

  it("the register keeps its own state, clears, flags and deletes, and says what isn't connected yet", () => {
    const transactionId = required(Sample.budget.transactions[0]).id

    const opened = update(
      started,
      Message.Navigated({ destination: { _tag: "Account", accountId: required(Sample.budget.accounts[0]).id } })
    )

    const clicked = update(
      opened.model,
      Message.GotAccount({ message: AccountUi.Message.ClickedRow({ transactionId }) })
    )

    const cleared = update(
      clicked.model,
      Message.GotAccount({ message: AccountUi.Message.PressedMenu({ action: { _tag: "Cleared" } }) })
    )

    assert.deepStrictEqual(names(clicked), [])
    assert.deepStrictEqual(sessionOf(clicked.model).ui.account.selected, [transactionId])
    assert.deepStrictEqual(names(cleared), ["SetCleared"])

    const flagged = update(
      clicked.model,
      Message.GotAccount({ message: AccountUi.Message.PressedMenu({ action: { _tag: "Flag", flag: "red" } }) })
    )

    const duplicated = update(
      clicked.model,
      Message.GotAccount({ message: AccountUi.Message.PressedMenu({ action: { _tag: "Duplicate" } }) })
    )

    assert.deepStrictEqual([names(flagged), names(duplicated)], [["FlagEntries"], ["NotYet"]])

    const removed = update(
      clicked.model,
      Message.GotAccount({ message: AccountUi.Message.PressedMenu({ action: { _tag: "Delete" } }) })
    )

    assert.deepStrictEqual(names(removed), ["DeleteEntries"])

    const typed = run(opened.model, [
      Message.GotAccount({ message: AccountUi.Message.StartedAdding() }),
      Message.GotAccount({
        message: AccountUi.Message.GotEditor({ message: Editor.EditorMessage.OpenedPicker({ line: null }) })
      }),
      Message.GotAccount({
        message: AccountUi.Message.GotEditor({ message: Editor.EditorMessage.SearchedCategories({ text: "zzz" }) })
      }),
      Message.GotAccount({ message: AccountUi.Message.ChoseFirstMatch({ orClose: true }) })
    ])

    assert.deepStrictEqual(
      Option.map(sessionOf(typed.model).ui.account.editing, (draft) => draft.picking),
      Option.some(null)
    )

    const nothing = update(
      update(opened.model, Message.GotAccount({ message: AccountUi.Message.PressedEscape() })).model,
      Message.GotAccount({ message: AccountUi.Message.PressedMenu({ action: { _tag: "Delete" } }) })
    )

    assert.deepStrictEqual(names(nothing), [])
  })
})

const editing = (model: Model, messages: ReadonlyArray<Editor.EditorMessage>) =>
  run(model, [
    Message.GotAccount({ message: AccountUi.Message.StartedAdding() }),
    ...messages.map((message) => Message.GotAccount({ message: AccountUi.Message.GotEditor({ message }) })),
    Message.GotAccount({ message: AccountUi.Message.SavedEdit({ andAnother: false }) })
  ])

const reconcile = (model: Model) =>
  run(model, [
    Message.GotAccount({ message: AccountUi.Message.PressedReconcile() }),
    Message.GotAccount({ message: AccountUi.Message.AnsweredReconcile({ matches: true }) })
  ])

describe("saving in the register", () => {
  const started = loadedOn(desk)
  const first = required(Sample.budget.accounts[0])
  const other = required(Sample.budget.accounts.find((account) => account.id !== first.id && !account.closed))
  it("records a new transaction in the open account, or the first open account from All Accounts, schedules a repeating one and enters a schedule", () => {
    const inAccount = update(
      started,
      Message.Navigated({ destination: { _tag: "Account", accountId: first.id } })
    ).model

    const typed = [
      Editor.EditorMessage.TypedPayee({ text: "Corner Store" }),
      Editor.EditorMessage.TypedOutflow({ text: "45.50" })
    ]

    assert.deepStrictEqual(names(editing(inAccount, typed)), ["RecordEntry"])
    assert.deepStrictEqual(
      names(editing(update(started, Message.Navigated({ destination: { _tag: "Accounts" } })).model, typed)),
      ["RecordEntry"]
    )

    const repeating = editing(inAccount, [
      ...typed,
      Editor.EditorMessage.ChoseRepeat({ repeat: "weekly" }),
      Editor.EditorMessage.TypedDate({ text: "2026-02-16" })
    ])

    const entered = update(
      inAccount,
      Message.GotAccount({ message: AccountUi.Message.PressedEnter({ scheduleId: SampleAccounts.scheduleId(1) }) })
    )

    assert.deepStrictEqual([names(repeating), names(entered)], [["ScheduleEntry"], ["EnterScheduled"]])
    const everywhere = update(started, Message.Navigated({ destination: { _tag: "Accounts" } })).model
    assert.deepStrictEqual(
      [names(reconcile(inAccount)), names(reconcile(everywhere))],
      [["ReconcileAccount"], ["NotYet"]]
    )

    const oldChequing = update(
      started,
      Message.Navigated({ destination: { _tag: "Account", accountId: SampleAccounts.accountId(5) } })
    ).model

    const pressed = (model: Model, message: AccountUi.Message) => names(update(model, Message.GotAccount({ message })))
    assert.deepStrictEqual(
      [
        pressed(oldChequing, AccountUi.Message.PressedReopenAccount()),
        pressed(oldChequing, AccountUi.Message.PressedCloseAccount()),
        pressed(inAccount, AccountUi.Message.PressedCloseAccount())
      ],
      [["ReopenAccount"], ["CloseAccount"], []]
    )
  })

  it("a split is recorded with each of its lines", () => {
    const inAccount = update(
      started,
      Message.Navigated({ destination: { _tag: "Account", accountId: first.id } })
    ).model

    const category = required(Sample.budget.groups[0]?.categories[0]).id

    const result = editing(inAccount, [
      Editor.EditorMessage.TypedOutflow({ text: "20" }),
      Editor.EditorMessage.ChoseCategory({ key: "split" }),
      Editor.EditorMessage.ChoseLineCategory({ index: 0, key: `category:${category}` }),
      Editor.EditorMessage.RemovedLine({ index: 1 })
    ])

    assert.deepStrictEqual(names(result), ["RecordEntry"])
    assert.deepStrictEqual(
      sent(result).map((command) => command.args?.["placement"]),
      [
        {
          _tag: "Split",
          lines: [{ to: { _tag: "Category", categoryId: category }, amount: dollars(-20), memo: Memo.make("") }]
        }
      ]
    )
  })

  it("an edit and a new transfer are saved, while editing a transfer or a budget with no open account isn't connected yet", () => {
    const inAccount = update(
      started,
      Message.Navigated({ destination: { _tag: "Account", accountId: first.id } })
    ).model

    const transfer = editing(inAccount, [
      Editor.EditorMessage.TypedPayee({ text: `Transfer: ${other.name}` }),
      Editor.EditorMessage.TypedOutflow({ text: "10" })
    ])

    const closedOnly = update(
      unstartedWith(
        Option.some({
          ...Sample.budget,
          accounts: Sample.budget.accounts.map((account) => ({ ...account, closed: true }))
        })
      ),
      Message.Navigated({ destination: { _tag: "Accounts" } })
    ).model

    const nowhere = editing(closedOnly, [Editor.EditorMessage.TypedOutflow({ text: "10" })])
    const transactionId = required(Sample.budget.transactions.find((entry) => entry.accountId === first.id)).id

    const edited = run(inAccount, [
      Message.GotAccount({ message: AccountUi.Message.ClickedRow({ transactionId }) }),
      Message.GotAccount({ message: AccountUi.Message.ClickedRow({ transactionId }) }),
      Message.GotAccount({
        message: AccountUi.Message.GotEditor({ message: Editor.EditorMessage.TypedMemo({ text: "x" }) })
      }),
      Message.GotAccount({ message: AccountUi.Message.SavedEdit({ andAnother: false }) })
    ])

    const transferId = required(
      Sample.budget.transactions.find((entry) => entry.accountId === first.id && entry.assignment._tag === "Transfer")
    ).id

    const editedTransfer = run(inAccount, [
      Message.GotAccount({ message: AccountUi.Message.ClickedRow({ transactionId: transferId }) }),
      Message.GotAccount({ message: AccountUi.Message.ClickedRow({ transactionId: transferId }) }),
      Message.GotAccount({ message: AccountUi.Message.SavedEdit({ andAnother: false }) })
    ])

    const transferNowhere = editing(closedOnly, [
      Editor.EditorMessage.TypedPayee({ text: `Transfer: ${other.name}` }),
      Editor.EditorMessage.TypedOutflow({ text: "10" })
    ])

    assert.deepStrictEqual(
      [names(transfer), names(nowhere), names(edited), names(editedTransfer), names(transferNowhere)],
      [["TransferEntry"], ["NotYet"], ["EditEntry"], ["NotYet"], ["NotYet"]]
    )
  })
})

const unstartedWith = (budget: Option.Option<typeof Sample.budget>) =>
  update(desk, Message.Loaded({ data: Sample.data(undefined, Sample.copying, budget) })).model

describe("an editor waits for its save", () => {
  const started = loadedOn(desk)
  const first = required(Sample.budget.accounts[0])
  const categoryId = required(required(Sample.budget.groups[0]).categories[0]).id
  const loblaws = required(SamplePayees.payees.find((payee) => payee.name === "Loblaws")).id
  const landed = Message.Changed({ budget: Option.some(Sample.budget), history: { canUndo: true, canRedo: false } })
  const inAccount = update(started, Message.Navigated({ destination: { _tag: "Account", accountId: first.id } })).model

  const registerSave = editing(inAccount, [
    Editor.EditorMessage.TypedPayee({ text: "Corner Store" }),
    Editor.EditorMessage.TypedOutflow({ text: "45.50" })
  ]).model

  const budgetSave = run(started, [
    Message.GotBudget({ message: BudgetUi.Message.StartedAssigning({ categoryId }) }),
    Message.GotBudget({ message: BudgetUi.Message.Typed({ text: "400" }) }),
    Message.GotBudget({ message: BudgetUi.Message.Saved() })
  ]).model

  const entrySave = run(started, [
    Message.OpenedEntry(),
    Message.GotEntry({ message: EntryUi.Message.Chose({ payeeId: loblaws }) }),
    Message.GotEntry({ message: EntryUi.Message.TypedAmount({ text: "12" }) }),
    Message.GotEntry({ message: EntryUi.Message.Saved() })
  ]).model

  const saves = [registerSave, budgetSave, entrySave]

  it("keeps the editor open while its save is on the way, and closes it once the save lands", () => {
    assert.isTrue(saves.every((model) => savingIn(sessionOf(model).ui)))
    const after = saves.map((model) => sessionOf(update(model, landed).model).ui)

    assert.isTrue(after.every((ui) => !savingIn(ui)))
    assert.deepStrictEqual(
      after.map((ui) => [Option.isSome(ui.account.editing), ui.budget.opened._tag, Option.isSome(ui.entry)]),
      [
        [false, "Closed", false],
        [false, "Closed", false],
        [false, "Closed", false]
      ]
    )
    assert.isFalse(savingIn(sessionOf(started).ui))
    assert.deepStrictEqual(sessionOf(update(started, landed).model).ui, sessionOf(started).ui)
  })

  it("leaves the editor open with what was typed when its save fails", () => {
    const after = saves.map((model) => sessionOf(update(model, Message.Failed({ error: "down" })).model).ui)

    assert.isTrue(after.every((ui) => !savingIn(ui)))
    assert.deepStrictEqual(
      after.map((ui) => [Option.isSome(ui.account.editing), ui.budget.opened._tag, Option.isSome(ui.entry)]),
      [
        [true, "Closed", false],
        [false, "Assigning", false],
        [false, "Closed", true]
      ]
    )
  })
})
