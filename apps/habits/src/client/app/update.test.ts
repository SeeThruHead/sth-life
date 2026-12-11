import * as Form from "@sth-life/framework/Form.ts"
import { RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Layer, Option } from "effect"
import { OtlpExporter } from "effect/observability"
import { TestClock } from "effect/testing"
import { GroupName } from "@sth-life/habits-domain/catalogue/Group.ts"
import { HabitName } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { defaultPreferences } from "@sth-life/habits-domain/settings/Preferences.ts"
import { BoardId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import { Count } from "@sth-life/habits-domain/tracking/DayCount.ts"
import { addDays } from "@sth-life/kernel/Day.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { BrowserPush } from "../api/BrowserPush.ts"
import { Phone } from "../../../test/phone.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Dashboard from "../pages/dashboard/update.ts"
import * as Editor from "../pages/habits/editor/draft.ts"
import * as Habits from "../pages/habits/update.ts"
import * as Progress from "../pages/progress/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Today from "../pages/today/update.ts"
import * as Sample from "../sample/sample.ts"
import { Message } from "./messages.ts"
import { initial } from "./model.ts"
import type { Model, Ready } from "./model.ts"
import { rows as todayRows } from "../pages/today/props.ts"
import { progressFor } from "../lib/progress.ts"
import { currentBoard, init, update } from "./update.ts"
import type { Return } from "./update.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const clients = Layer.mergeAll(
  ApiClient.layer("https://habits.test"),
  AuthClient.layer("https://habits.test"),
  AppVersion.layer("https://habits.test"),
  BrowserPush.layer,
  Phone,
  OtlpExporter.layerFlusher
)

const phone = initial(390, "https://habits.test", false)
const desk = initial(1400, "https://habits.test", false)
const data = Sample.data()
const stretch = required(Sample.habits.find((habit) => habit.name === "Stretch"))
const meditate = required(Sample.habits.find((habit) => habit.name === "Meditate"))

const loadedOn = (model: Model): Model => update(model, Message.Loaded({ data })).model

const sessionOf = (model: Model): Ready => {
  if (model.session._tag !== "Ready") throw new Error(`expected Ready, got ${model.session._tag}`)

  return model.session
}

const names = (result: Return) => (result.commands ?? []).map((command) => command.name)

const run = (model: Model, messages: ReadonlyArray<Message>): Return =>
  messages.reduce<Return>(
    (result, message) => {
      const next = update(result.model, message)

      return { model: next.model, commands: [...(result.commands ?? []), ...(next.commands ?? [])] }
    },
    { model }
  )

const swipe = (id: HabitId) =>
  [
    Today.Message.PressedRow({ id, at: 0, x: 200, y: 300, avoid: false }),
    Today.Message.MovedRow({ id, x: 100, y: 300 }),
    Today.Message.SwipedRow({ id }),
    Today.Message.ReleasedRow({ id })
  ].map((message) => Message.GotToday({ message }))

const deferredNow = (model: Model) => sessionOf(model).data.counts.deferred ?? []

const valueOf = (model: Model, name: string) => {
  const session = sessionOf(model)
  const rows = todayRows(session.data)

  return required(rows.find((row) => row.name === name)).value
}

describe("loading", () => {
  it("starts by loading everything", () => {
    assert.deepStrictEqual(names(init(phone)), ["LoadAll"])
  })

  it("opens Today on a phone and the first dashboard on a desktop", () => {
    assert.strictEqual(sessionOf(loadedOn(phone)).page, "today")
    assert.strictEqual(sessionOf(loadedOn(desk)).page, "board")
    assert.deepStrictEqual(sessionOf(loadedOn(desk)).board, Option.some(required(data.boards[0]).id))
  })

  it("a reload keeps the page you were on and clears any error", () => {
    const onHabits = update(loadedOn(phone), Message.Navigated({ page: "habits", board: null })).model
    const failed = update(onHabits, Message.Failed({ error: "boom" })).model
    const reloaded = update(failed, Message.Loaded({ data })).model

    assert.strictEqual(sessionOf(reloaded).page, "habits")
    assert.isTrue(Option.isNone(reloaded.notice))
  })

  it("a failure shows a notice and reloads the truth from the server", () => {
    const failed = update(loadedOn(phone), Message.Failed({ error: "The server can't be reached." }))

    assert.deepStrictEqual(failed.model.notice, Option.some("The server can't be reached."))
    assert.deepStrictEqual(names(failed), ["LoadAll"])
    assert.isTrue(Option.isNone(update(failed.model, Message.DismissedNotice()).model.notice))
    assert.deepStrictEqual(names(update(phone, Message.Failed({ error: "x" }))), [])
  })

  it("a refusal shows why and keeps the notice, since nothing changed that needs reloading", () => {
    const refused = update(loadedOn(phone), Message.Refused({ reason: "It's already done today" }))

    assert.deepStrictEqual(refused.model.notice, Option.some("It's already done today"))
    assert.deepStrictEqual(names(refused), [])
  })

  it("a refused change the screen already showed says why and reloads, so the screen shows what was kept", () => {
    const refused = update(
      loadedOn(phone),
      Message.RefusedChange({ reason: "There is nothing logged for that day to undo" })
    )

    assert.deepStrictEqual(refused.model.notice, Option.some("There is nothing logged for that day to undo"))
    assert.deepStrictEqual(names(refused), ["LoadAll"])
    assert.deepStrictEqual(names(update(phone, Message.RefusedChange({ reason: "x" }))), [])
  })
})

describe("signing in", () => {
  it("shows the sign in form when the server says nobody is signed in", () => {
    const signedOut = update(phone, Message.SignedOut()).model

    assert.strictEqual(signedOut.session._tag, "SignedOut")
  })

  it("submits credentials, then loads everything once signed in", () => {
    const signedOut = update(phone, Message.SignedOut()).model

    const filled = run(signedOut, [
      Message.GotAuth({ message: Auth.Message.ChangedUsername({ value: "Shane" }) }),
      Message.GotAuth({ message: Auth.Message.ChangedPassword({ value: "x" }) }),
      Message.GotAuth({ message: Auth.Message.Submitted() })
    ])

    assert.deepStrictEqual(names(filled), ["Authenticate"])
    assert.deepInclude(required(filled.commands?.[0]).args ?? {}, { username: "shane", mode: "login" })

    const authenticated = update(filled.model, Message.Authenticated())
    assert.strictEqual(authenticated.model.session._tag, "Loading")
    assert.deepStrictEqual(names(authenticated), ["LoadAll"])
  })

  it("ignores sign in form messages once signed in", () => {
    const ready = loadedOn(phone)

    assert.strictEqual(update(ready, Message.GotAuth({ message: Auth.Message.Submitted() })).model, ready)
  })
})

describe("today", () => {
  it("a tap counts straight away and is sent to the server", () => {
    const tapped = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.PressedRow({ id: stretch.id, at: 0, x: 0, y: 0, avoid: false }) }),
      Message.GotToday({ message: Today.Message.ReleasedRow({ id: stretch.id }) }),
      Message.GotToday({ message: Today.Message.TappedRow({ id: stretch.id, avoid: false }) })
    ])

    assert.strictEqual(valueOf(tapped.model, "Stretch"), 1)
    assert.deepStrictEqual(names(tapped), ["WaitForHold", "Tap"])
    assert.deepInclude(required(tapped.commands?.[1]).args ?? {}, {
      habitId: stretch.id,
      undo: false,
      forDay: Sample.today
    })
  })

  it("on an earlier day, a tap or a slip is logged for that day", () => {
    const yesterday = addDays(Sample.today, -1)

    const back = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.PressedEarlier() }),
      Message.GotToday({ message: Today.Message.KeyedRow({ id: stretch.id, key: "Delete", avoid: false }) }),
      Message.GotToday({ message: Today.Message.KeyedRow({ id: stretch.id, key: "Enter", avoid: false }) })
    ])

    assert.deepInclude(required(back.commands?.at(-1)).args ?? {}, { habitId: stretch.id, forDay: yesterday })
  })

  it("a tap on a habit that no longer exists does nothing", () => {
    const gone = update(
      loadedOn(desk),
      Message.GotDashboard({
        message: Dashboard.Message.ToggledToday({
          id: HabitId.make("01900000-0000-7000-8000-0000000000fe"),
          done: false
        })
      })
    )

    assert.deepStrictEqual(names(gone), [])
  })

  it("a habit already at its limit for the day ignores another tap", () => {
    const again = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.KeyedRow({ id: meditate.id, key: "Enter", avoid: false }) })
    ])

    assert.deepStrictEqual(names(again), [])
    assert.strictEqual(valueOf(again.model, "Meditate"), 1)
  })

  it("holding an avoided habit records a slip on a clean day and takes it back on a slipped one", () => {
    const doomscrolling = required(Sample.habits.find((habit) => habit.name === "Doomscrolling"))
    const sugar = required(Sample.habits.find((habit) => habit.name === "No sugar"))

    const held = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.KeyedRow({ id: doomscrolling.id, key: "Enter", avoid: true }) }),
      Message.GotToday({ message: Today.Message.KeyedRow({ id: sugar.id, key: "Enter", avoid: true }) })
    ])

    assert.deepStrictEqual(names(held), ["Tap", "Tap"])
    assert.strictEqual(valueOf(held.model, "Doomscrolling"), 0)
    assert.strictEqual(valueOf(held.model, "No sugar"), 1)
  })

  it("the phone's store and its connection drive what the app shows, and say when it is offline", () => {
    const offline = update(loadedOn(phone), Message.ConnectionChanged({ online: false }))
    const tapped = { ...data.counts, counts: [{ habitId: stretch.id, day: Sample.today, count: Count.make(1) }] }

    const changed = update(
      offline.model,
      Message.StoreChanged({ catalogue: data.catalogue, counts: tapped, boards: data.boards })
    )

    const back = update(changed.model, Message.ConnectionChanged({ online: true }))
    const fromPhone = update(phone, Message.LoadedOffline({ data }))

    assert.isTrue(offline.model.offline)
    assert.isTrue(changed.model.offline)
    assert.strictEqual(valueOf(changed.model, "Stretch"), 1)
    assert.isFalse(back.model.offline)
    assert.isTrue(fromPhone.model.offline)
    assert.isFalse(update(fromPhone.model, Message.DismissedOffline()).model.offline)
    assert.isFalse(update(fromPhone.model, Message.Loaded({ data })).model.offline)
  })

  it("when the page is hidden, it sends the traces it is holding before the browser can drop them", () => {
    const resumed = update(loadedOn(phone), Message.Resumed())
    const signedOut = update(phone, Message.Resumed())

    assert.deepStrictEqual(names(resumed), ["CheckVersion", "LoadAll"])
    assert.deepStrictEqual(names(signedOut), ["CheckVersion"])
    assert.deepStrictEqual(update(resumed.model, Message.VersionChecked()).model, resumed.model)
    assert.deepStrictEqual(names(update(loadedOn(phone), Message.Ticked())), ["CheckVersion"])

    const hidden = update(loadedOn(phone), Message.Hidden())

    assert.deepStrictEqual(names(hidden), ["FlushAndUpdate"])
    assert.deepStrictEqual(hidden.model, loadedOn(phone))
    assert.deepStrictEqual(update(hidden.model, Message.TelemetryFlushed()).model, hidden.model)
  })

  describe("putting a habit off", () => {
    const laundry = required(Sample.habits.find((habit) => habit.name === "Laundry"))

    const weekly = required(
      Array.from({ length: 60 }, (_, index) => ({
        ...laundry,
        id: HabitId.make(`01900000-0000-7000-8000-fa00000000${String(index).padStart(2, "0")}`),
        name: HabitName.make("Swim")
      })).find((habit) => progressFor(data.counts, { habits: [habit], groups: [] })(habit).canDefer)
    )

    const withWeekly = { ...data, catalogue: { ...data.catalogue, habits: [...data.catalogue.habits, weekly] } }
    const loaded = update(phone, Message.Loaded({ data: withWeekly })).model

    const deferredRow = (model: Model, id: HabitId) =>
      required(todayRows(sessionOf(model).data).find((row) => row.id === id)).deferred

    it("a finger moving over a row it has already let go of changes nothing, so the page doesn't redraw", () => {
      const swiped = run(loaded, swipe(weekly.id))

      const again = update(
        swiped.model,
        Message.GotToday({ message: Today.Message.MovedRow({ id: weekly.id, x: 50, y: 300 }) })
      )

      assert.strictEqual(again.model, swiped.model)
      assert.deepStrictEqual(names(again), [])
    })

    it("a swipe left defers a habit due today straight away and saves it", () => {
      const swiped = run(loaded, swipe(weekly.id))

      assert.isTrue(deferredRow(swiped.model, weekly.id))
      assert.deepStrictEqual(names(swiped), ["WaitForHold", "Defer"])
      assert.deepInclude(required(swiped.commands?.[1]).args ?? {}, { habitId: weekly.id, undo: false })
    })

    it('choosing "Take back putting it off" in the menu takes the deferral back, and opening the habit goes to its page', () => {
      const swiped = run(loaded, swipe(weekly.id))

      const held = run(swiped.model, [
        Message.GotToday({ message: Today.Message.PressedMenu({ id: weekly.id }) }),
        Message.GotToday({ message: Today.Message.TouchedMenu() }),
        Message.GotToday({ message: Today.Message.ChoseAction({ id: weekly.id, action: "TakeBackPutOff" }) })
      ])

      assert.isFalse(deferredRow(held.model, weekly.id))
      assert.deepStrictEqual(names(held), ["Defer"])
      assert.deepInclude(required(held.commands?.[0]).args ?? {}, { habitId: weekly.id, undo: true })

      const opened = run(swiped.model, [
        Message.GotToday({ message: Today.Message.PressedMenu({ id: weekly.id }) }),
        Message.GotToday({ message: Today.Message.TouchedMenu() }),
        Message.GotToday({ message: Today.Message.ChoseAction({ id: weekly.id, action: "OpenHabit" }) })
      ])

      assert.strictEqual(sessionOf(opened.model).page, "habits")
    })

    it("a habit that can't be put off today stays as it is, and is still sent so the refusal can say why", () => {
      const swiped = run(loaded, swipe(stretch.id))
      const unknown = run(loaded, swipe(HabitId.make("01900000-0000-7000-8000-fb0000000001")))

      assert.isFalse(deferredRow(swiped.model, stretch.id))
      assert.deepStrictEqual(names(swiped), ["WaitForHold", "Defer"])
      assert.deepStrictEqual(names(unknown), ["WaitForHold", "Defer"])
    })

    it("on an earlier day, a hold on a habit deferred today undoes a tap, not the deferral", () => {
      const swiped = run(loaded, swipe(weekly.id))

      const back = run(swiped.model, [
        Message.GotToday({ message: Today.Message.PressedEarlier() }),
        Message.GotToday({ message: Today.Message.KeyedRow({ id: weekly.id, key: "Backspace", avoid: false }) })
      ])

      assert.notInclude(names(back), "Defer")
    })

    it("in a group, deferring hands today to the next habit, and deferring that one puts both back", () => {
      const sample = Sample.grouped(defaultPreferences.appearance)
      const inGroup = sample.catalogue.groups.flatMap((group) => group.habitIds)

      const grouped = {
        ...sample,
        catalogue: {
          ...sample.catalogue,
          habits: sample.catalogue.habits.map((habit) =>
            inGroup.includes(habit.id) ? { ...habit, trackedSince: Sample.today } : habit
          )
        }
      }

      const start = update(phone, Message.Loaded({ data: grouped })).model
      const groupIds = grouped.catalogue.groups.flatMap((group) => group.habitIds)

      const dueInGroup = (model: Model) =>
        todayRows(sessionOf(model).data)
          .filter((row) => groupIds.includes(row.id) && row.due)
          .map((row) => row.id)

      const first = required(dueInGroup(start)[0])
      const once = run(start, swipe(first))
      const second = required(dueInGroup(once.model).find((id) => id !== first))
      const twice = run(once.model, swipe(second))

      assert.deepStrictEqual(
        deferredNow(once.model).map((each) => each.habitId),
        [first]
      )
      assert.deepStrictEqual(deferredNow(twice.model), [])
      assert.deepStrictEqual(dueInGroup(twice.model), [first])
      assert.deepStrictEqual(names(twice), ["WaitForHold", "Defer"])
    })
  })

  it("an undo takes the tap back, and does nothing when there is nothing to undo", () => {
    const undone = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.KeyedRow({ id: meditate.id, key: "Backspace", avoid: false }) })
    ])

    const nothing = run(loadedOn(phone), [
      Message.GotToday({ message: Today.Message.KeyedRow({ id: stretch.id, key: "Delete", avoid: false }) })
    ])

    assert.strictEqual(valueOf(undone.model, "Meditate"), 0)
    assert.deepStrictEqual(names(undone), ["Tap"])
    assert.deepStrictEqual(names(nothing), [])
  })

  it.effect("a finished hold timer reports back to the Today page", () =>
    Effect.gen(function* () {
      const pressed = update(
        loadedOn(phone),
        Message.GotToday({ message: Today.Message.PressedRow({ id: stretch.id, at: 5, x: 0, y: 0, avoid: false }) })
      )

      const timer = required(pressed.commands?.[0])
      const fiber = yield* Effect.forkChild(timer.effect.pipe(Effect.provide(clients)))
      yield* TestClock.adjust("450 millis")

      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(
        held,
        Message.GotToday({ message: Today.Message.HeldRow({ id: stretch.id, startedAt: 5 }) })
      )
    })
  )

  it("adding a habit from an empty day opens the habit editor", () => {
    const adding = update(loadedOn(phone), Message.GotToday({ message: Today.Message.PressedAddHabit() })).model

    assert.strictEqual(sessionOf(adding).page, "habits")
    assert.isTrue(Option.isSome(sessionOf(adding).ui.habits.draft))
  })
})

describe("habits", () => {
  it("saving sends the habit, and the saved habit replaces the old one", () => {
    const saved = run(loadedOn(phone), [
      Message.GotHabits({ message: Habits.Message.OpenedHabit({ id: stretch.id }) }),
      Message.GotHabits({ message: Habits.Message.GotEditor({ message: Editor.Message.SteppedWeight({ by: 1 }) }) }),
      Message.GotHabits({ message: Habits.Message.Saved() })
    ])

    const created = run(loadedOn(phone), [
      Message.GotHabits({ message: Habits.Message.StartedNew() }),
      Message.GotHabits({
        message: Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: "Run" }) })
      }),
      Message.GotHabits({ message: Habits.Message.Saved() })
    ])

    const replaced = update(
      saved.model,
      Message.HabitSaved({ habit: { ...stretch, name: HabitName.make("Long stretch") } })
    ).model

    assert.deepStrictEqual(names(saved), ["SaveHabit"])
    assert.deepStrictEqual(names(created), ["SaveHabit"])
    assert.strictEqual(
      sessionOf(replaced).data.catalogue.habits.find((habit) => habit.id === stretch.id)?.name,
      "Long stretch"
    )
    assert.strictEqual(sessionOf(replaced).data.catalogue.habits.length, Sample.habits.length)
  })

  it("archiving removes the habit straight away", () => {
    const archived = run(loadedOn(phone), [
      Message.GotHabits({ message: Habits.Message.OpenedHabit({ id: stretch.id }) }),
      Message.GotHabits({ message: Habits.Message.Archived() })
    ])

    assert.deepStrictEqual(names(archived), ["ArchiveHabit"])
    assert.isFalse(sessionOf(archived.model).data.catalogue.habits.some((habit) => habit.id === stretch.id))
    assert.strictEqual(update(archived.model, Message.HabitArchived({ habitId: stretch.id })).model, archived.model)
  })

  it("logging a habit from its page logs it for today, like a tap", () => {
    const logged = run(loadedOn(phone), [
      Message.GotHabits({ message: Habits.Message.OpenedHabit({ id: stretch.id }) }),
      Message.GotHabits({ message: Habits.Message.LoggedToday() })
    ])

    assert.deepStrictEqual(names(logged), ["Tap"])
  })

  it("a new category is added and chosen for the habit being drafted", () => {
    const drafting = run(update(phone, Message.Loaded({ data: Sample.empty(defaultPreferences.appearance) })).model, [
      Message.GotHabits({ message: Habits.Message.StartedNew() }),
      Message.GotHabits({ message: Habits.Message.StartedCategory() }),
      Message.GotHabits({ message: Habits.Message.ChangedCategoryName({ name: "Fitness" }) }),
      Message.GotHabits({ message: Habits.Message.SavedCategory() })
    ])

    const category = required(Sample.categories[0])
    const created = update(drafting.model, Message.CategoryCreated({ category })).model

    assert.deepStrictEqual(names(drafting), ["CreateCategory"])
    assert.deepStrictEqual(sessionOf(created).data.catalogue.categories, [category])
    assert.strictEqual(Option.getOrThrow(sessionOf(created).ui.habits.draft).categoryId.value, category.id)
  })
})

describe("groups", () => {
  it("saving a group sends it and keeps the saved group; removing one drops it straight away", () => {
    const loaded = update(phone, Message.Loaded({ data: Sample.grouped(defaultPreferences.appearance) })).model
    const workouts = required(sessionOf(loaded).data.catalogue.groups[0])

    const saved = run(loaded, [
      Message.GotHabits({ message: Habits.Message.OpenedGroup({ id: workouts.id }) }),
      Message.GotHabits({ message: Habits.Message.SavedGroup() })
    ])

    const renamed = { ...workouts, name: GroupName.make("Training") }
    const kept = update(saved.model, Message.GroupSaved({ group: renamed })).model

    const removed = run(loaded, [
      Message.GotHabits({ message: Habits.Message.OpenedGroup({ id: workouts.id }) }),
      Message.GotHabits({ message: Habits.Message.RemovedGroup() })
    ])

    assert.deepStrictEqual(names(saved), ["SaveGroup"])
    assert.deepStrictEqual(sessionOf(kept).data.catalogue.groups, [renamed])
    assert.deepStrictEqual(names(removed), ["RemoveGroup"])
    assert.deepStrictEqual(sessionOf(removed.model).data.catalogue.groups, [])
    assert.strictEqual(update(removed.model, Message.GroupRemoved({ groupId: workouts.id })).model, removed.model)
  })
})

const inSettings = (model: Model, message: Settings.Message) => update(model, Message.GotSettings({ message }))

describe("settings", () => {
  it("checks notifications and admin rights once the first load lands, and sends the browser's answers to the server", () => {
    const first = update(phone, Message.Loaded({ data }))
    const again = update(first.model, Message.Loaded({ data }))

    const checked = update(
      first.model,
      Message.GotSettings({ message: Settings.Message.GotPushCheck({ state: "off", key: "BKey" }) })
    ).model

    const settings = (message: Settings.Message) => update(checked, Message.GotSettings({ message }))

    assert.deepStrictEqual(names(first), ["LoadRewards", "CheckPush", "CheckAdmin"])
    assert.deepStrictEqual(names(again), ["LoadRewards"])
    assert.deepStrictEqual(names(settings(Settings.Message.PressedEnablePush())), ["EnablePush"])
    assert.deepStrictEqual(names(settings(Settings.Message.PressedDisablePush())), ["DisablePush"])
    assert.deepStrictEqual(names(settings(Settings.Message.PressedTestPush())), ["SendTestPush"])
  })

  it("a new palette applies at once and is saved", () => {
    const chosen = update(
      loadedOn(phone),
      Message.GotSettings({ message: Settings.Message.ChosePalette({ palette: "dusk" }) })
    )

    const preferences = sessionOf(chosen.model).data.profile.profile.preferences

    assert.strictEqual(preferences.appearance.palette, "dusk")
    assert.deepStrictEqual(names(chosen), ["SavePreferences"])
    assert.strictEqual(
      sessionOf(update(chosen.model, Message.PreferencesSaved({ preferences: { ...preferences, away: true } })).model)
        .data.profile.profile.preferences.away,
      true
    )
  })

  it("creates a token, shows its secret once, and revokes tokens straight away", () => {
    const named = run(loadedOn(phone), [
      Message.GotSettings({ message: Settings.Message.ChangedTokenName({ name: "Codex" }) }),
      Message.GotSettings({ message: Settings.Message.CreatedToken() })
    ])

    const token = {
      ...required(data.profile.tokens[0]),
      name: ApiTokenName.make("Codex"),
      id: required(data.profile.tokens[0]).id
    }

    const created = update(named.model, Message.TokenCreated({ secret: "s3cret", token })).model
    const revoked = update(created, Message.GotSettings({ message: Settings.Message.RevokedToken({ id: token.id }) }))

    assert.deepStrictEqual(names(named), ["CreateToken"])
    assert.deepStrictEqual(sessionOf(created).ui.settings.secret, Option.some("s3cret"))
    assert.deepStrictEqual(names(revoked), ["RevokeToken"])
    assert.lengthOf(sessionOf(revoked.model).data.profile.tokens, 0)
    assert.strictEqual(update(revoked.model, Message.TokenRevoked({ tokenId: token.id })).model, revoked.model)
  })

  it("exporting, choosing a backup and restoring it each ask for the right work, and a restore reloads everything", () => {
    const loaded = loadedOn(phone)
    const summary = { categories: 1, habits: 2, entries: 3, boards: 1 }
    const confirming = inSettings(loaded, Settings.Message.GotBackup({ file: "{}", summary })).model

    assert.deepStrictEqual(names(inSettings(loaded, Settings.Message.PressedExport())), ["ExportBackup"])
    assert.deepStrictEqual(names(inSettings(loaded, Settings.Message.PressedRestore())), ["ChooseBackup"])
    assert.deepStrictEqual(names(inSettings(confirming, Settings.Message.ConfirmedRestore())), ["RestoreBackup"])
    assert.deepStrictEqual(names(inSettings(loaded, Settings.Message.Restored({ summary }))), ["LoadAll"])
  })

  it("an admin's back up, choose and restore each ask for the right work", () => {
    const loaded = loadedOn(phone)
    const admin = (message: AdminBackup.Message) => inSettings(loaded, Settings.Message.Admin({ message }))
    const confirming = admin(AdminBackup.Message.GotFile({ file: "{}", summary: { tables: 1, rows: 2 } })).model

    const confirm = update(
      confirming,
      Message.GotSettings({ message: Settings.Message.Admin({ message: AdminBackup.Message.ConfirmedRestore() }) })
    )

    assert.deepStrictEqual(names(admin(AdminBackup.Message.PressedBackUp())), ["BackUpNow"])
    assert.deepStrictEqual(names(admin(AdminBackup.Message.PressedRestore())), ["ChooseAdminBackup"])
    assert.deepStrictEqual(names(confirm), ["RestoreAdminBackup"])
    assert.deepStrictEqual(names(admin(AdminBackup.Message.GotStatus({ admin: true }))), [])
  })

  it("logging out asks the server to end the session", () => {
    const out = update(loadedOn(phone), Message.GotSettings({ message: Settings.Message.PressedLogOut() }))

    assert.deepStrictEqual(names(out), ["LogOut"])
  })
})

describe("dashboards", () => {
  it("rearranging saves the board, and the saved board replaces it", () => {
    const board = required(data.boards[0])
    const tile = required(board.tiles[0])

    const removed = update(
      loadedOn(desk),
      Message.GotDashboard({ message: Dashboard.Message.RemovedTile({ key: tile.key }) })
    )

    const shown = Option.getOrThrow(currentBoard(sessionOf(removed.model)))
    const saved = update(removed.model, Message.BoardSaved({ board })).model

    assert.deepStrictEqual(names(removed), ["SaveBoard"])
    assert.lengthOf(shown.tiles, board.tiles.length - 1)
    assert.lengthOf(Option.getOrThrow(currentBoard(sessionOf(saved))).tiles, board.tiles.length)
  })

  it("unchecking a habit on the dashboard undoes it", () => {
    const unchecked = update(
      loadedOn(desk),
      Message.GotDashboard({ message: Dashboard.Message.ToggledToday({ id: meditate.id, done: true }) })
    )

    assert.deepStrictEqual(names(unchecked), ["Tap"])
    assert.strictEqual(valueOf(unchecked.model, "Meditate"), 0)
  })

  it("changing the range is only a view change, not a save", () => {
    const ranged = update(loadedOn(desk), Message.GotDashboard({ message: Dashboard.Message.ChoseWeeks({ weeks: 4 }) }))

    assert.deepStrictEqual(names(ranged), [])
    assert.strictEqual(sessionOf(ranged.model).ui.dashboard.weeks, 4)
  })

  it("checking a habit on the dashboard logs it", () => {
    const checked = update(
      loadedOn(desk),
      Message.GotDashboard({ message: Dashboard.Message.ToggledToday({ id: stretch.id, done: false }) })
    )

    assert.deepStrictEqual(names(checked), ["Tap"])
    assert.strictEqual(valueOf(checked.model, "Stretch"), 1)
  })

  it("an unknown board falls back to the first one, and a missing board leaves nothing to show", () => {
    const elsewhere = update(
      loadedOn(desk),
      Message.Navigated({ page: "board", board: BoardId.make("01900000-0000-7000-8000-0000000000ff") })
    ).model

    const empty = update(desk, Message.Loaded({ data: { ...data, boards: [] } })).model

    assert.strictEqual(Option.getOrThrow(currentBoard(sessionOf(elsewhere))).id, required(data.boards[0]).id)
    assert.isTrue(Option.isNone(currentBoard(sessionOf(empty))))
    assert.deepStrictEqual(
      names(update(empty, Message.GotDashboard({ message: Dashboard.Message.ToggledEditing() }))),
      []
    )
  })
})

describe("progress", () => {
  it("remembers the chosen range", () => {
    const chosen = update(loadedOn(phone), Message.GotProgress({ message: Progress.Message.ChoseWeeks({ weeks: 26 }) }))

    assert.strictEqual(sessionOf(chosen.model).ui.progress.weeks, 26)
  })
})

describe("layout", () => {
  it("tracks the window width and ignores page messages before loading", () => {
    assert.strictEqual(update(phone, Message.Resized({ width: 1200 })).model.width, 1200)
    assert.strictEqual(
      update(phone, Message.StoreChanged({ catalogue: data.catalogue, counts: data.counts, boards: data.boards })).model
        .session,
      phone.session
    )
    assert.strictEqual(update(phone, Message.GotToday({ message: Today.Message.PressedAddHabit() })).model, phone)
  })

  it.effect("rewards load with everything else, and a reward set up in the habit sheet is started, then reloaded", () =>
    Effect.gen(function* () {
      const overview = { unavailable: null, rewards: [] }
      const ready = loadedOn(phone)
      const withRewards = update(ready, Message.RewardsLoaded({ overview })).model

      const saved = run(withRewards, [
        Message.GotHabits({ message: Habits.Message.OpenedHabit({ id: meditate.id }) }),
        Message.GotHabits({ message: Habits.Message.SettingUpReward() }),
        Message.GotHabits({ message: Habits.Message.SavedReward({ habitId: meditate.id }) })
      ])

      const changed = update(withRewards, Message.RewardsChanged())
      const offline = yield* (changed.commands?.[0]?.effect ?? Effect.die("no command")).pipe(Effect.provide(clients))

      assert.include(names(update(phone, Message.Loaded({ data }))), "LoadRewards")
      assert.deepStrictEqual(sessionOf(withRewards).ui.rewards, overview)
      assert.deepStrictEqual(names(saved), ["StartReward"])
      const rewardId = RewardId.make("01900000-0000-7000-8000-000000000001")

      const sheet = run(withRewards, [
        Message.GotHabits({ message: Habits.Message.OpenedHabit({ id: meditate.id }) })
      ]).model

      assert.deepStrictEqual(
        names(
          run(sheet, [
            Message.GotHabits({
              message: Habits.Message.EditingReward({ draft: { amount: Form.filled("50"), rewardId } })
            }),
            Message.GotHabits({ message: Habits.Message.SavedReward({ habitId: meditate.id }) }),
            Message.GotHabits({ message: Habits.Message.StoppedReward({ rewardId }) })
          ])
        ),
        ["ChangeReward", "StopReward"]
      )
      assert.deepStrictEqual(names(changed), ["LoadRewards"])
      assert.deepStrictEqual(offline, Message.RewardsLoaded({ overview: null }))
    })
  )
})
