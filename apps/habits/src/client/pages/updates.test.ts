import { HabitName } from "../../domains/catalogue/Habit.ts"
import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import * as Auth from "./auth/update.ts"
import * as Habits from "./habits/update.ts"
import * as Editor from "./habits/editor/draft.ts"
import * as GroupEditor from "./habits/editor/group.ts"
import { GroupName } from "../../domains/catalogue/Group.ts"
import { RestDays } from "../../domains/catalogue/Habit.ts"
import { GroupId } from "../../kernel/Ids.ts"
import * as Dashboard from "./dashboard/update.ts"
import * as Settings from "./settings/update.ts"
import * as Progress from "./progress/update.ts"
import * as Today from "./today/update.ts"
import { categories, habits, boards, data, today } from "../sample/sample.ts"
import { TileKey, TileRef } from "../../domains/dashboards/Board.ts"
import { defaultPreferences } from "../../domains/identity/Preferences.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const habit = required(habits[0])
const category = required(categories[0])
const other = required(habits[1])
const context = { habits, categories, groups: [], today }
const draftOf = (model: Habits.Model) => Option.getOrThrow(model.draft)
const categoryOf = (model: Habits.Model) => Option.getOrThrow(model.category)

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
    const long = Auth.update(Auth.initial, Auth.Message.ChangedPassword({ value: "p".repeat(201) })).model
    expect(Form.errors(Auth.update(long, Auth.Message.LeftPassword()).model.password)).toEqual([
      "Use 200 characters or fewer"
    ])
    const password = Auth.update(username, Auth.Message.ChangedPassword({ value: " secret " })).model
    const login = Auth.update(password, Auth.Message.Submitted())
    expect(login.outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "login", username: "shane", password: " secret ", displayName: "" })
    )
    expect(login.model.busy).toBe(true)
    expect(Auth.update(login.model, Auth.Message.Submitted())).toEqual({ model: login.model })
    const signup = Auth.update(password, Auth.Message.ChoseMode({ mode: "signup" })).model
    expect(Form.errors(Auth.update(signup, Auth.Message.Submitted()).model.displayName)).toEqual(["Enter your name"])
    const unnamed = Auth.update(signup, Auth.Message.ChangedDisplayName({ value: "n".repeat(121) })).model
    expect(Form.errors(Auth.update(unnamed, Auth.Message.LeftDisplayName()).model.displayName)).toEqual([
      "Use 120 characters or fewer"
    ])
    const named = Auth.update(signup, Auth.Message.ChangedDisplayName({ value: " Shane " })).model
    expect(Auth.update(named, Auth.Message.Submitted()).outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "signup", username: "shane", password: " secret ", displayName: "Shane" })
    )
    const failed = Auth.update(login.model, Auth.Message.Failed({ error: "Denied" })).model
    expect(failed.busy).toBe(false)
    expect(Option.getOrThrow(failed.failure)).toBe("Denied")
    expect(Option.isNone(Auth.update(failed, Auth.Message.ChangedUsername({ value: "other" })).model.failure)).toBe(
      true
    )
  })
})

describe("habit editor lifecycle", () => {
  it("opens known habits, rejects missing ones, validates and saves edits", () => {
    expect(
      Option.isNone(
        Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), {
          habits: [],
          categories,
          groups: [],
          today
        }).model.draft
      )
    ).toBe(true)
    const opened = Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), context).model
    expect(draftOf(opened).habitId).toBe(habit.id)
    const edited = Habits.update(
      opened,
      Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: " Walk " }) }),
      context
    ).model
    const saved = Habits.update(edited, Habits.Message.Saved(), context)
    expect(saved.outMessage).toEqual(
      Habits.OutMessage.UpdateHabit({ habitId: habit.id, patch: { name: HabitName.make("Walk") } })
    )
    expect(Habits.update(opened, Habits.Message.Saved(), context).outMessage).toBeUndefined()
    const unknownOriginal = { ...opened, draft: Option.map(opened.draft, (draft) => ({ ...draft, original: null })) }
    expect(Habits.update(unknownOriginal, Habits.Message.Saved(), context).outMessage).toMatchObject({
      _tag: "UpdateHabit",
      patch: { name: habit.name, weight: habit.weight }
    })
    const named = Habits.update(
      Habits.update(Habits.initial, Habits.Message.StartedNew(), context).model,
      Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: "Run" }) }),
      context
    ).model
    expect(Habits.update(named, Habits.Message.Saved(), context).outMessage).toMatchObject({
      _tag: "CreateHabit",
      config: { name: "Run" }
    })
    expect(Option.isNone(saved.model.draft)).toBe(true)
    expect(Habits.update(Habits.initial, Habits.Message.Saved(), context)).toEqual({ model: Habits.initial })
    const fresh = Habits.update(Habits.initial, Habits.Message.StartedNew(), context).model
    const unsaved = draftOf(Habits.update(fresh, Habits.Message.Saved(), context).model)
    expect(Form.errors(unsaved.name)).toEqual(["Enter a name"])
    const noCategory = Habits.update(Habits.initial, Habits.Message.StartedNew(), {
      habits,
      categories: [],
      groups: [],
      today
    }).model
    expect(Form.errors(draftOf(Habits.update(noCategory, Habits.Message.Saved(), context).model).categoryId)).toEqual([
      "Choose a category, or add one first"
    ])
    const counted = [
      Editor.Message.ChangedName({ name: "Water" }),
      Editor.Message.ChoseMeasure({ measure: "count" }),
      Editor.Message.ChangedUnit({ unit: "u".repeat(25) }),
      Editor.Message.LeftUnit(),
      Editor.Message.LeftName()
    ].reduce((model, message) => Habits.update(model, Habits.Message.GotEditor({ message }), context).model, fresh)
    expect(Form.errors(draftOf(counted).unit)).toEqual(["Use 24 characters or fewer"])
    expect(Form.errors(draftOf(counted).name)).toEqual([])
    const tapped = Habits.update(
      counted,
      Habits.Message.GotEditor({ message: Editor.Message.ChoseMeasure({ measure: "check" }) }),
      context
    ).model
    expect(Habits.update(tapped, Habits.Message.Saved(), context).outMessage).toMatchObject({
      _tag: "CreateHabit",
      config: { name: "Water", unit: "", target: 1 }
    })
    expect(Option.isNone(Habits.update(fresh, Habits.Message.Cancelled(), context).model.draft)).toBe(true)
    expect(Habits.update(opened, Habits.Message.Archived(), context).outMessage).toEqual(
      Habits.OutMessage.ArchiveHabit({ habitId: habit.id })
    )
    expect(Habits.update(fresh, Habits.Message.Archived(), context).outMessage).toBeUndefined()
    expect(Habits.update(Habits.initial, Habits.Message.Archived(), context).outMessage).toBeUndefined()
    const logged = Habits.update(opened, Habits.Message.LoggedToday(), context)
    expect(logged.outMessage).toEqual(Habits.OutMessage.LogToday({ habitId: habit.id }))
    expect(Option.isNone(logged.model.draft)).toBe(true)
    expect(Habits.update(fresh, Habits.Message.LoggedToday(), context).outMessage).toBeUndefined()
    expect(
      Habits.update(
        Habits.initial,
        Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: "ignored" }) }),
        context
      ).model
    ).toEqual(Habits.initial)
  })
  it("validates category names, preserves selected categories, and selects the first new one", () => {
    expect(Habits.update(Habits.initial, Habits.Message.SavedCategory(), context)).toEqual({ model: Habits.initial })
    const started = Habits.update(Habits.initial, Habits.Message.StartedCategory(), context).model
    const invalid = Habits.update(started, Habits.Message.SavedCategory(), context).model
    expect(Form.errors(categoryOf(invalid).name)).toEqual(["Enter a name"])
    const named = Habits.update(invalid, Habits.Message.ChangedCategoryName({ name: " Health " }), context).model
    expect(Form.errors(categoryOf(named).name)).toEqual([])
    const typed = Habits.update(started, Habits.Message.ChangedCategoryName({ name: "x".repeat(81) }), context).model
    expect(Form.errors(categoryOf(typed).name)).toEqual([])
    const left = Habits.update(typed, Habits.Message.LeftCategoryName(), context).model
    expect(Form.errors(categoryOf(left).name)).toEqual(["Use 80 characters or fewer"])
    const colored = Habits.update(named, Habits.Message.ChoseCategoryHue({ hue: "clay" }), context).model
    expect(Habits.update(colored, Habits.Message.SavedCategory(), context).outMessage).toMatchObject({
      _tag: "CreateCategory",
      fields: { name: "Health", hue: "clay" }
    })
    expect(Option.isNone(Habits.update(colored, Habits.Message.CancelledCategory(), context).model.category)).toBe(true)
    const empty = Habits.update(Habits.initial, Habits.Message.StartedNew(), {
      habits: [],
      categories: [],
      groups: [],
      today
    }).model
    const added = Habits.Message.CategoryAdded({ id: category.id, hue: category.hue })
    expect(draftOf(Habits.update(empty, added, context).model).categoryId.value).toBe(category.id)
    const existing = Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), context).model
    expect(draftOf(Habits.update(existing, added, context).model).categoryId.value).toBe(habit.categoryId)
    expect(Habits.update(Habits.initial, added, context).model).toEqual(Habits.initial)
  })
})

const groupOf = (model: Habits.Model) => Option.getOrThrow(model.group)

describe("groups on the habits page", () => {
  const third = required(habits[2])
  const workouts = {
    id: GroupId.make("01900000-0000-7000-8000-0000000000f1"),
    name: GroupName.make("Workouts"),
    habitIds: [habit.id, other.id],
    restDays: RestDays.make(1),
    startsOn: today
  }
  const grouped = { ...context, groups: [workouts] }
  const step = (model: Habits.Model, message: Habits.Message, with_ = grouped) => Habits.update(model, message, with_)
  const editing = (model: Habits.Model, message: GroupEditor.Message) =>
    step(model, Habits.Message.GotGroup({ message })).model

  it("makes a new group from what was named and picked, and checks it first", () => {
    const started = step(Habits.initial, Habits.Message.StartedGroup({ habitId: null })).model
    expect(groupOf(started).habitIds.value).toBe("")
    const unchecked = step(started, Habits.Message.SavedGroup())
    expect(unchecked.outMessage).toBeUndefined()
    expect(Form.errors(groupOf(unchecked.model).name)).toEqual(["Enter a name"])
    expect(Form.errors(groupOf(unchecked.model).habitIds)).toEqual(["Choose at least two habits"])

    const named = editing(started, GroupEditor.Message.ChangedName({ name: " Mornings " }))
    const left = editing(named, GroupEditor.Message.LeftName())
    const picked = [habit.id, third.id, other.id].reduce(
      (model, habitId) => editing(model, GroupEditor.Message.ToggledHabit({ habitId })),
      left
    )
    const unpicked = editing(picked, GroupEditor.Message.ToggledHabit({ habitId: other.id }))
    const rested = [1, 1, 1, -4].reduce(
      (model, by) => editing(model, GroupEditor.Message.SteppedRest({ by })),
      unpicked
    )
    expect(groupOf(rested).restDays).toBe(0)
    expect(groupOf(editing(unpicked, GroupEditor.Message.SteppedRest({ by: 5 }))).restDays).toBe(3)

    const saved = step(rested, Habits.Message.SavedGroup())
    expect(Option.isNone(saved.model.group)).toBe(true)
    expect(saved.outMessage).toEqual(
      Habits.OutMessage.SaveGroup({
        groupId: null,
        fields: { name: GroupName.make("Mornings"), habitIds: [habit.id, third.id], restDays: RestDays.make(0) }
      })
    )
    expect(step(Habits.initial, Habits.Message.SavedGroup())).toEqual({ model: Habits.initial })
  })

  it("starts a group with the habit being edited already picked", () => {
    const started = step(Habits.initial, Habits.Message.StartedGroup({ habitId: third.id })).model
    expect(GroupEditor.members(groupOf(started))).toEqual([third.id])
    expect(groupOf(started).restDays).toBe(1)
  })

  it("opens a group to change or remove it, and closes without a trace when cancelled", () => {
    expect(
      Option.isNone(
        step(Habits.initial, Habits.Message.OpenedGroup({ id: GroupId.make("01900000-0000-7000-8000-0000000000f9") }))
          .model.group
      )
    ).toBe(true)
    const opened = step(Habits.initial, Habits.Message.OpenedGroup({ id: workouts.id })).model
    expect(GroupEditor.members(groupOf(opened))).toEqual([habit.id, other.id])

    const renamed = editing(opened, GroupEditor.Message.ChangedName({ name: "Training" }))
    expect(step(renamed, Habits.Message.SavedGroup()).outMessage).toEqual(
      Habits.OutMessage.SaveGroup({
        groupId: workouts.id,
        fields: { name: GroupName.make("Training"), habitIds: workouts.habitIds, restDays: workouts.restDays }
      })
    )
    expect(step(opened, Habits.Message.RemovedGroup())).toEqual({
      model: { ...opened, group: Option.none() },
      outMessage: Habits.OutMessage.RemoveGroup({ groupId: workouts.id })
    })
    const fresh = step(Habits.initial, Habits.Message.StartedGroup({ habitId: null })).model
    expect(step(fresh, Habits.Message.RemovedGroup())).toEqual({ model: Habits.initial })
    expect(step(opened, Habits.Message.CancelledGroup()).model).toEqual(Habits.initial)
    expect(editing(Habits.initial, GroupEditor.Message.LeftName())).toEqual(Habits.initial)
  })

  it("puts the habit being edited into a group, and takes it out again", () => {
    const thirdOpen = step(Habits.initial, Habits.Message.OpenedHabit({ id: third.id })).model
    const choosing = step(thirdOpen, Habits.Message.ChoosingGroup({ open: true })).model
    expect(choosing.choosingGroup).toBe(true)
    expect(step(choosing, Habits.Message.ChoosingGroup({ open: false })).model.choosingGroup).toBe(false)

    const joined = step(choosing, Habits.Message.JoinedGroup({ id: workouts.id }))
    expect(joined.model.choosingGroup).toBe(false)
    expect(joined.outMessage).toEqual(
      Habits.OutMessage.SaveGroup({
        groupId: workouts.id,
        fields: { name: workouts.name, habitIds: [habit.id, other.id, third.id], restDays: workouts.restDays }
      })
    )
    expect(
      step(choosing, Habits.Message.JoinedGroup({ id: GroupId.make("01900000-0000-7000-8000-0000000000f9") }))
        .outMessage
    ).toBeUndefined()

    const three = { ...context, groups: [{ ...workouts, habitIds: [habit.id, other.id, third.id] }] }
    expect(step(thirdOpen, Habits.Message.LeftGroup(), three).outMessage).toEqual(
      Habits.OutMessage.SaveGroup({
        groupId: workouts.id,
        fields: { name: workouts.name, habitIds: [habit.id, other.id], restDays: workouts.restDays }
      })
    )
    const habitOpen = step(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id })).model
    expect(step(habitOpen, Habits.Message.LeftGroup()).outMessage).toEqual(
      Habits.OutMessage.RemoveGroup({ groupId: workouts.id })
    )
    expect(step(thirdOpen, Habits.Message.LeftGroup()).outMessage).toBeUndefined()
  })

  it("forgets an open group list when another habit opens, a new one starts, or the editor closes", () => {
    const choosing = { ...Habits.initial, choosingGroup: true }
    expect(step(choosing, Habits.Message.OpenedHabit({ id: habit.id })).model.choosingGroup).toBe(false)
    expect(step(choosing, Habits.Message.StartedNew()).model.choosingGroup).toBe(false)
    expect(step(choosing, Habits.Message.Cancelled()).model.choosingGroup).toBe(false)
  })
})

describe("dashboard arrangement", () => {
  const board = required(boards[0])
  it("moves tiles within bounds, preserves absent keys, and creates unique keys", () => {
    const tiles = board.tiles
    const first = required(tiles[0])
    expect(Dashboard.moved(tiles, first.key, 999).at(-1)).toEqual(first)
    expect(Dashboard.moved(tiles, required(tiles.at(-1)).key, -999)[0]).toEqual(tiles.at(-1))
    expect(Dashboard.moved(tiles, TileKey.make("missing"), 1)).toBe(tiles)
    expect(Dashboard.freshKey([{ ...first, key: TileKey.make("score-1") }], "score", TileRef.make(""))).toBe("score-2")
    expect(Dashboard.freshKey([], "slot", TileRef.make("morning"))).toBe("slot-morning-1")
  })
  it("edits views, persists arrangement, and translates today toggles", () => {
    const update = (message: Dashboard.Message, model = Dashboard.initial) => Dashboard.update(model, message, board)
    expect(update(Dashboard.Message.ChoseWeeks({ weeks: 26 })).model.weeks).toBe(26)
    expect(update(Dashboard.Message.ToggledAdding()).model.adding).toBe(true)
    expect(update(Dashboard.Message.ToggledEditing(), { ...Dashboard.initial, adding: true }).model).toMatchObject({
      editing: true,
      adding: false
    })
    const key = required(board.tiles[0]).key
    const removed = update(Dashboard.Message.RemovedTile({ key }))
    expect(removed.outMessage).toMatchObject({ board: { tiles: board.tiles.filter((tile) => tile.key !== key) } })
    const resized = update(Dashboard.Message.ResizedTile({ key }))
    expect(resized.outMessage).toMatchObject({
      board: { tiles: [{ ...board.tiles[0], span: 12 }, ...board.tiles.slice(1)] }
    })
    expect(update(Dashboard.Message.MovedTile({ key, by: 1 })).outMessage).toMatchObject({
      board: { tiles: Dashboard.moved(board.tiles, key, 1) }
    })
    expect(
      update(Dashboard.Message.AddedTile({ kind: "slot", ref: TileRef.make("evening") })).outMessage
    ).toMatchObject({
      board: { tiles: [...board.tiles, { key: "slot-evening-1", kind: "slot", ref: "evening", span: 4 }] }
    })
    expect(update(Dashboard.Message.ToggledToday({ id: habit.id, done: false })).outMessage).toEqual(
      Dashboard.OutMessage.Logged({ id: habit.id })
    )
    expect(update(Dashboard.Message.ToggledToday({ id: habit.id, done: true })).outMessage).toEqual(
      Dashboard.OutMessage.Undone({ id: habit.id })
    )
  })
})

const patchFor = (message: Settings.Message) =>
  Settings.update(Settings.initial, message, defaultPreferences).outMessage

const settingsAfter = (model: Settings.Model, message: Settings.Message) =>
  Settings.update(model, message, defaultPreferences)

describe("backups in settings", () => {
  const summary = { categories: 1, habits: 2, entries: 3, boards: 1 }

  it("export asks for the file and then offers it to save", () => {
    const pressed = settingsAfter(Settings.initial, Settings.Message.PressedExport())
    const ready = settingsAfter(
      pressed.model,
      Settings.Message.GotExport({ href: "data:x", fileName: "habits-my-data.json" })
    )

    expect(pressed.model.backup).toEqual({ _tag: "Preparing" })
    expect(pressed.outMessage).toEqual(Settings.OutMessage.ExportBackup())
    expect(ready.model.backup).toEqual({ _tag: "Ready", href: "data:x", fileName: "habits-my-data.json" })
  })

  it("restore reads a chosen file, shows what's in it, and only restores once confirmed", () => {
    const choosing = settingsAfter(Settings.initial, Settings.Message.PressedRestore())
    const confirming = settingsAfter(choosing.model, Settings.Message.GotBackup({ file: "{}", summary }))
    const restoring = settingsAfter(confirming.model, Settings.Message.ConfirmedRestore())
    const restored = settingsAfter(restoring.model, Settings.Message.Restored({ summary }))

    expect(choosing).toEqual({
      model: { ...Settings.initial, backup: { _tag: "Checking" } },
      outMessage: Settings.OutMessage.ChooseBackup()
    })
    expect(confirming.model.backup).toEqual({ _tag: "Confirming", file: "{}", summary })
    expect(restoring).toEqual({
      model: { ...Settings.initial, backup: { _tag: "Restoring" } },
      outMessage: Settings.OutMessage.RestoreBackup({ file: "{}" })
    })
    expect(restored.model.backup).toEqual({ _tag: "Restored", summary })
  })

  it("cancelling, a failure, or confirming with nothing to restore leave nothing restored", () => {
    const confirming = settingsAfter(Settings.initial, Settings.Message.GotBackup({ file: "{}", summary })).model

    expect(settingsAfter(confirming, Settings.Message.CancelledRestore()).model.backup).toEqual({ _tag: "Idle" })
    expect(
      settingsAfter(confirming, Settings.Message.BackupFailed({ reason: "That file isn't a backup" })).model.backup
    ).toEqual({
      _tag: "Failed",
      reason: "That file isn't a backup"
    })
    expect(settingsAfter(Settings.initial, Settings.Message.ConfirmedRestore())).toEqual({ model: Settings.initial })
  })
})

describe("preferences and progress", () => {
  it("expands categories independently and switches chart range", () => {
    const second = required(categories[1]).id
    const expanded = { ...Progress.initial, expanded: [category.id, second] }
    expect(
      Progress.update(Progress.initial, Progress.Message.ToggledCategory({ id: category.id })).model.expanded
    ).toEqual([category.id])
    expect(Progress.update(expanded, Progress.Message.ToggledCategory({ id: category.id })).model.expanded).toEqual([
      second
    ])
    expect(Progress.update(expanded, Progress.Message.ChoseWeeks({ weeks: 12 })).model.weeks).toBe(12)
  })
  it("emits preference patches while preserving other settings and enforcing bounds", () => {
    expect(patchFor(Settings.Message.ChoseLook({ look: "calm" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, look: "calm" } }
    })
    expect(patchFor(Settings.Message.ChosePalette({ palette: "dusk" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, palette: "dusk" } }
    })
    expect(patchFor(Settings.Message.ChoseMode({ mode: "dark" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, mode: "dark" } }
    })
    expect(patchFor(Settings.Message.SteppedCutoff({ by: 100 }))).toMatchObject({ patch: { dayCutoffHour: 6 } })
    expect(patchFor(Settings.Message.SteppedCutoff({ by: -100 }))).toMatchObject({ patch: { dayCutoffHour: 0 } })
    expect(patchFor(Settings.Message.ToggledAway())).toMatchObject({ patch: { away: !defaultPreferences.away } })
    expect(patchFor(Settings.Message.SteppedAwayShare({ by: 200 }))).toMatchObject({ patch: { awayShare: 100 } })
    expect(patchFor(Settings.Message.SteppedAwayShare({ by: -200 }))).toMatchObject({ patch: { awayShare: 0 } })
    const reminder = required(defaultPreferences.reminders[0])
    expect(patchFor(Settings.Message.ToggledReminder({ slot: reminder.slot }))).toMatchObject({
      patch: { reminders: [{ ...reminder, on: !reminder.on }, ...defaultPreferences.reminders.slice(1)] }
    })
    expect(patchFor(Settings.Message.SteppedReminder({ slot: reminder.slot, by: -9999 }))).toMatchObject({
      patch: { reminders: [{ ...reminder, minute: 300 }, ...defaultPreferences.reminders.slice(1)] }
    })
    expect(patchFor(Settings.Message.SteppedReminder({ slot: reminder.slot, by: 9999 }))).toMatchObject({
      patch: { reminders: [{ ...reminder, minute: 1380 }, ...defaultPreferences.reminders.slice(1)] }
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
  it("turning notifications on or off shows a check until the browser answers, and a test shows its outcome", () => {
    const early = settingsAfter(Settings.initial, Settings.Message.PressedEnablePush())
    expect(early.outMessage).toBeUndefined()
    expect(Option.getOrThrow(early.model.pushNote)).toMatch(/Still checking/)
    const checked = settingsAfter(Settings.initial, Settings.Message.GotPushCheck({ state: "off", key: "BKey" })).model
    expect(checked.push).toBe("off")
    const enabling = settingsAfter(checked, Settings.Message.PressedEnablePush())
    expect(enabling.model.push).toBe("checking")
    expect(enabling.outMessage).toEqual(Settings.OutMessage.EnablePush({ key: "BKey" }))
    const on = settingsAfter(enabling.model, Settings.Message.GotPushState({ state: "on", note: Option.none() })).model
    expect(on.push).toBe("on")
    const testing = settingsAfter(on, Settings.Message.PressedTestPush())
    expect(testing.outMessage).toEqual(Settings.OutMessage.SendTestPush())
    expect(Option.getOrThrow(testing.model.pushNote)).toBe("Sending…")
    const sent = settingsAfter(testing.model, Settings.Message.GotPushNote({ note: "Sent" })).model
    expect(sent.push).toBe("on")
    expect(Option.getOrThrow(sent.pushNote)).toBe("Sent")
    const disabling = settingsAfter(testing.model, Settings.Message.PressedDisablePush())
    expect(disabling.outMessage).toEqual(Settings.OutMessage.DisablePush())
    expect(Option.isNone(disabling.model.pushNote)).toBe(true)
  })
})

const keyOutcomes: { readonly [key: string]: Today.OutMessage | undefined } = {
  Enter: Today.OutMessage.Logged({ id: habit.id }),
  " ": Today.OutMessage.Logged({ id: habit.id }),
  Backspace: Today.OutMessage.Undone({ id: habit.id }),
  Delete: Today.OutMessage.Undone({ id: habit.id }),
  Escape: undefined
}

const todayStep = (model: Today.Model, message: Today.Message) => Today.update(model, message, { today, from: today })

describe("today gestures", () => {
  const id = habit.id
  const press = todayStep(Today.initial, Today.Message.PressedRow({ id, at: 10, x: 0, y: 0, avoid: false }))
  it("distinguishes taps, holds, cancelled presses, and stale timer callbacks", () => {
    expect(Today.isHolding(press.model, id)).toBe(true)
    expect(Today.isHolding(press.model, other.id)).toBe(false)
    expect(todayStep(press.model, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(todayStep(press.model, Today.Message.TappedRow({ id, avoid: false })).outMessage).toEqual(
      Today.OutMessage.Logged({ id })
    )
    expect(todayStep(Today.initial, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(todayStep(press.model, Today.Message.HeldRow({ id, startedAt: 9 })).model).toBe(press.model)
    expect(todayStep(press.model, Today.Message.HeldRow({ id: other.id, startedAt: 10 })).model).toBe(press.model)
    const held = todayStep(press.model, Today.Message.HeldRow({ id, startedAt: 10 }))
    expect(held.outMessage).toEqual(Today.OutMessage.Undone({ id }))
    expect(Today.isHolding(held.model, id)).toBe(false)
    expect(todayStep(held.model, Today.Message.HeldRow({ id, startedAt: 10 })).outMessage).toBeUndefined()
    expect(todayStep(held.model, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(Today.isPressing(todayStep(press.model, Today.Message.LeftRow({ id })).model)).toBe(false)
    expect(todayStep(held.model, Today.Message.LeftRow({ id })).model).toBe(held.model)
    expect(todayStep(Today.initial, Today.Message.PressedAddHabit()).outMessage).toEqual(Today.OutMessage.AddHabit())
  })
  it.each(["Enter", " ", "Backspace", "Delete", "Escape"])("supports keyboard %s", (key) => {
    const result = todayStep(Today.initial, Today.Message.KeyedRow({ id, key, avoid: false }))
    expect(result.outMessage).toEqual(keyOutcomes[key])
  })
})
