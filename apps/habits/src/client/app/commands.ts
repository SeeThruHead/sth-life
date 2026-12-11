import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { DateTime, Duration, Effect, Option, Schema } from "effect"
import { OtlpExporter } from "effect/observability"
import * as Command from "foldkit/command"
import * as File from "foldkit/file"
import { CategoryFields } from "@sth-life/habits-domain/catalogue/Category.ts"
import { GroupFields } from "@sth-life/habits-domain/catalogue/Group.ts"
import { HabitConfig, HabitPatch } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Board } from "@sth-life/habits-domain/dashboards/Board.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { PreferencesPatch } from "@sth-life/habits-domain/settings/Preferences.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ApiTokenId, EntryId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as SnapshotFormat from "@sth-life/framework/SnapshotFormat.ts"
import { BrowserPush } from "../api/BrowserPush.ts"
import { LocalLog } from "../api/LocalLog.ts"
import { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import type { ProfileView } from "../../features/account/contract.ts"
import { habitsBackup } from "../../features/backup/format.ts"
import type { HabitsBackup } from "../../features/backup/format.ts"
import * as BoardSteps from "../../features/dashboards/steps.ts"
import * as HabitSteps from "../../features/habits/steps.ts"
import * as LogSteps from "../../features/log/steps.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { PushState } from "../api/BrowserPush.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { Message } from "./messages.ts"

const reason = (error: unknown): string => {
  if (Schema.is(Schema.TaggedStruct("RpcClientError", {}))(error))
    return "The server can't be reached. Your last change may not be saved."

  if (Schema.is(Schema.Struct({ message: Schema.String }))(error) && error.message !== "") return error.message

  return "Something went wrong. Try again."
}

const failed = (error: unknown) => Effect.succeed(Message.Failed({ error: reason(error) }))

const isUnauthenticated = Schema.is(Schema.TaggedStruct("Unauthenticated", {}))

const isTransport = Schema.is(Schema.TaggedStruct("RpcClientError", {}))

const asUser = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(LocalStore, (local) =>
    Effect.flatMap(local.user, (userId) => Effect.provideService(effect, Actor, Actor.of({ userId })))
  )

const stored = Effect.gen(function* () {
  const catalogue = yield* HabitSteps.listHabits({})
  const counts = yield* LogSteps.countsFor({})
  const boards = yield* BoardSteps.listBoards({})

  return { catalogue, counts, boards }
})

export const readStore = asUser(stored)

const opened = Effect.fnUntraced(function* (profile: ProfileView, online: boolean) {
  const local = yield* LocalStore
  yield* local.use(profile.profile.userId)
  const data = { profile, ...(yield* Effect.orDie(readStore)) }

  return online ? Message.Loaded({ data }) : Message.LoadedOffline({ data })
})

const fromPhone = Effect.fnUntraced(function* (error: unknown) {
  if (isUnauthenticated(error)) return Message.SignedOut()

  if (!isTransport(error)) return yield* failed(error)
  const local = yield* LocalLog
  const saved = yield* local.profile

  if (Option.isNone(saved)) return yield* failed(error)

  return yield* opened(saved.value, false)
})

export const LoadAll = Command.define("LoadAll", {
  messages: [Message.Loaded, Message.LoadedOffline, Message.SignedOut, Message.Failed],
  execute: Effect.gen(function* () {
    const api = yield* ApiClient
    const local = yield* LocalLog
    const profile = yield* api.GetProfile({ withTokens: true })
    yield* local.saveProfile(profile)

    return yield* opened(profile, true)
  }).pipe(Effect.catch(fromPhone))
})

export const Authenticate = Command.define("Authenticate", {
  args: { mode: Auth.Mode, username: Schema.String, password: Schema.String, displayName: Schema.String },
  messages: [Message.GotAuth, Message.Authenticated],
  execute: Effect.fnUntraced(
    function* (input) {
      const auth = yield* AuthClient
      yield* input.mode === "signup" ? auth.signUp(input) : auth.logIn(input)

      return Message.Authenticated()
    },
    Effect.catch((error) => Effect.succeed(Message.GotAuth({ message: Auth.Message.Failed({ error }) })))
  )
})

export const LogOut = Command.define("LogOut", {
  messages: [Message.SignedOut],
  execute: Effect.flatMap(AuthClient, (auth) => auth.logOut).pipe(Effect.as(Message.SignedOut()))
})

const changed = Effect.map(readStore, (data) => Message.StoreChanged(data))

class PhoneStorageFailed extends Schema.TaggedError<PhoneStorageFailed, { readonly brand: unique symbol }>()(
  "PhoneStorageFailed",
  {}
) {}

const isPhoneStorageFailed = Schema.is(PhoneStorageFailed)

const savedOnPhone = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E | PhoneStorageFailed, R> =>
  effect.pipe(
    Effect.catchDefect(() => new PhoneStorageFailed()),
    Effect.retry({ times: 2, while: isPhoneStorageFailed })
  )

const settled = <E extends Error, R>(change: Effect.Effect<void, E, R>, unsaved: string) =>
  savedOnPhone(change).pipe(
    Effect.matchEffect({
      onFailure: (error) =>
        Effect.succeed(
          isPhoneStorageFailed(error)
            ? Message.Failed({ error: unsaved })
            : Message.RefusedChange({ reason: error.message })
        ),
      onSuccess: () => changed.pipe(Effect.catch(failed))
    })
  )

const press = Effect.fnUntraced(function* (habitId: HabitId, forDay: Day, undo: boolean) {
  const local = yield* LocalLog
  const stamp = { entryId: yield* newId(EntryId), occurredAt: yield* DateTime.now, deviceId: yield* local.deviceId }
  const input = { ...stamp, habitId, forDay }

  yield* undo ? asUser(LogSteps.undoLastTap(input)) : asUser(LogSteps.logTap(input))
})

export const Tap = Command.define("Tap", {
  args: { habitId: HabitId, forDay: Day, undo: Schema.Boolean },
  messages: [Message.StoreChanged, Message.RefusedChange, Message.Failed],
  execute: ({ habitId, forDay, undo }) =>
    settled(press(habitId, forDay, undo), "That tap couldn't be saved on this phone. Try again.")
})

const putOff = Effect.fnUntraced(function* (habitId: HabitId, undo: boolean) {
  const local = yield* LocalLog

  const input = {
    entryId: yield* newId(EntryId),
    occurredAt: yield* DateTime.now,
    deviceId: yield* local.deviceId,
    habitId
  }

  yield* undo ? asUser(LogSteps.undeferTap(input)) : asUser(LogSteps.deferTap(input))
})

export const Defer = Command.define("Defer", {
  args: { habitId: HabitId, undo: Schema.Boolean },
  messages: [Message.StoreChanged, Message.RefusedChange, Message.Failed],
  execute: ({ habitId, undo }) =>
    settled(putOff(habitId, undo), "Putting that off couldn't be saved on this phone. Try again.")
})

export const SaveHabit = Command.define("SaveHabit", {
  args: {
    save: Schema.Union([
      Schema.TaggedStruct("Create", { config: HabitConfig }),
      Schema.TaggedStruct("Update", { habitId: HabitId, patch: HabitPatch })
    ])
  },
  messages: [Message.HabitSaved, Message.Failed],
  execute: ({ save }) =>
    asUser(
      save._tag === "Create"
        ? HabitSteps.createHabit(save.config)
        : HabitSteps.updateHabit({ habitId: save.habitId, ...save.patch })
    ).pipe(
      Effect.map((habit) => Message.HabitSaved({ habit })),
      Effect.catch(failed)
    )
})

export const ArchiveHabit = Command.define("ArchiveHabit", {
  args: { habitId: HabitId },
  messages: [Message.HabitArchived, Message.Failed],
  execute: ({ habitId }) =>
    asUser(HabitSteps.archiveHabit({ habitId })).pipe(
      Effect.as(Message.HabitArchived({ habitId })),
      Effect.catch(failed)
    )
})

export const CreateCategory = Command.define("CreateCategory", {
  args: { fields: CategoryFields },
  messages: [Message.CategoryCreated, Message.Failed],
  execute: ({ fields }) =>
    asUser(HabitSteps.createCategory(fields)).pipe(
      Effect.map((category) => Message.CategoryCreated({ category })),
      Effect.catch(failed)
    )
})

export const SaveGroup = Command.define("SaveGroup", {
  args: { groupId: Schema.NullOr(GroupId), fields: GroupFields },
  messages: [Message.GroupSaved, Message.Failed],
  execute: ({ groupId, fields }) =>
    asUser(HabitSteps.saveGroup({ ...fields, ...(groupId === null ? {} : { groupId }) })).pipe(
      Effect.map((group) => Message.GroupSaved({ group })),
      Effect.catch(failed)
    )
})

export const RemoveGroup = Command.define("RemoveGroup", {
  args: { groupId: GroupId },
  messages: [Message.GroupRemoved, Message.Failed],
  execute: ({ groupId }) =>
    asUser(HabitSteps.removeGroup({ groupId })).pipe(Effect.as(Message.GroupRemoved({ groupId })), Effect.catch(failed))
})

export const SavePreferences = Command.define("SavePreferences", {
  args: { patch: PreferencesPatch },
  messages: [Message.PreferencesSaved, Message.Failed],
  execute: ({ patch }) =>
    Effect.flatMap(ApiClient, (api) => api.UpdatePreferences(patch)).pipe(
      Effect.map((preferences) => Message.PreferencesSaved({ preferences })),
      Effect.catch(failed)
    )
})

export const CreateToken = Command.define("CreateToken", {
  args: { name: ApiTokenName },
  messages: [Message.TokenCreated, Message.Failed],
  execute: ({ name }) =>
    Effect.flatMap(ApiClient, (api) => api.CreateApiToken({ name })).pipe(
      Effect.map((created) => Message.TokenCreated(created)),
      Effect.catch(failed)
    )
})

export const LoadRewards = Command.define("LoadRewards", {
  messages: [Message.RewardsLoaded],
  execute: Effect.flatMap(ApiClient, (api) => api.GetRewards({})).pipe(
    Effect.map((overview) => Message.RewardsLoaded({ overview })),
    Effect.orElseSucceed(() => Message.RewardsLoaded({ overview: null }))
  )
})

export const StartReward = Command.define("StartReward", {
  args: { habitId: HabitId, amount: Cents },
  messages: [Message.RewardsChanged, Message.Failed],
  execute: (input) =>
    Effect.flatMap(ApiClient, (api) => api.StartReward(input)).pipe(
      Effect.as(Message.RewardsChanged()),
      Effect.catch(failed)
    )
})

export const ChangeReward = Command.define("ChangeReward", {
  args: { rewardId: RewardId, amount: Cents },
  messages: [Message.RewardsChanged, Message.Failed],
  execute: (input) =>
    Effect.flatMap(ApiClient, (api) => api.ChangeReward(input)).pipe(
      Effect.as(Message.RewardsChanged()),
      Effect.catch(failed)
    )
})

export const StopReward = Command.define("StopReward", {
  args: { rewardId: RewardId },
  messages: [Message.RewardsChanged, Message.Failed],
  execute: (input) =>
    Effect.flatMap(ApiClient, (api) => api.StopReward(input)).pipe(
      Effect.as(Message.RewardsChanged()),
      Effect.catch(failed)
    )
})

export const RevokeToken = Command.define("RevokeToken", {
  args: { tokenId: ApiTokenId },
  messages: [Message.TokenRevoked, Message.Failed],
  execute: ({ tokenId }) =>
    Effect.flatMap(ApiClient, (api) => api.RevokeApiToken({ tokenId })).pipe(
      Effect.as(Message.TokenRevoked({ tokenId })),
      Effect.catch(failed)
    )
})

const toSettings = (message: Settings.Message) => Message.GotSettings({ message })

const backupFailed = (error: unknown) =>
  Effect.succeed(toSettings(Settings.Message.BackupFailed({ reason: reason(error) })))

export const ExportBackup = Command.define("ExportBackup", {
  messages: [Message.GotSettings],
  execute: Effect.flatMap(ApiClient, (api) => api.ExportData({})).pipe(
    Effect.map(({ file }) =>
      toSettings(
        Settings.Message.GotExport({
          href: `data:application/json;charset=utf-8,${encodeURIComponent(file)}`,
          fileName: "habits-my-data.json"
        })
      )
    ),
    Effect.catch(backupFailed)
  )
})

const summaryOf = (data: HabitsBackup) => ({
  categories: data.categories.length,
  habits: data.habits.length,
  entries: data.entries.length,
  boards: data.boards.length
})

export const ChooseBackup = Command.define("ChooseBackup", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const chosen = yield* File.select(["application/json", ".json"])

    if (Option.isNone(chosen)) return toSettings(Settings.Message.CancelledRestore())
    const file = yield* File.readAsText(chosen.value)
    const data = yield* habitsBackup.read(file)

    return toSettings(Settings.Message.GotBackup({ file, summary: summaryOf(data) }))
  }).pipe(Effect.catch(backupFailed))
})

export const RestoreBackup = Command.define("RestoreBackup", {
  args: { file: Schema.String },
  messages: [Message.GotSettings],
  execute: ({ file }) =>
    Effect.flatMap(ApiClient, (api) => api.ImportData({ file })).pipe(
      Effect.map((summary) => toSettings(Settings.Message.Restored({ summary }))),
      Effect.catch(backupFailed)
    )
})

const toAdmin = (message: AdminBackup.Message) => toSettings(Settings.Message.Admin({ message }))

const adminFailed = (error: unknown) => Effect.succeed(toAdmin(AdminBackup.Message.Failed({ reason: reason(error) })))

const habitsDatabase = SnapshotFormat.formatOf("habits")

export const CheckAdmin = Command.define("CheckAdmin", {
  messages: [Message.GotSettings],
  execute: Effect.flatMap(ApiClient, (api) => api.AdminStatus({})).pipe(
    Effect.map(({ admin }) => toAdmin(AdminBackup.Message.GotStatus({ admin }))),
    Effect.orElseSucceed(() => toAdmin(AdminBackup.Message.GotStatus({ admin: false })))
  )
})

export const BackUpNow = Command.define("BackUpNow", {
  messages: [Message.GotSettings],
  execute: Effect.flatMap(ApiClient, (api) => api.BackUpNow({})).pipe(
    Effect.map(({ file }) =>
      toAdmin(
        AdminBackup.Message.GotBackup({ href: AdminBackup.hrefOf(file), fileName: AdminBackup.fileName("habits") })
      )
    ),
    Effect.catch(adminFailed)
  )
})

export const ChooseAdminBackup = Command.define("ChooseAdminBackup", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const chosen = yield* File.select(["application/json", ".json"])

    if (Option.isNone(chosen)) return toAdmin(AdminBackup.Message.CancelledRestore())
    const file = yield* File.readAsText(chosen.value)
    const contents = yield* habitsDatabase.read(file)

    return toAdmin(AdminBackup.Message.GotFile({ file, summary: SnapshotFormat.summaryOf(contents) }))
  }).pipe(Effect.catch(adminFailed))
})

const reloadSoon = Effect.forkDetach(
  Effect.delay(
    Effect.sync(() => globalThis.location.reload()),
    "4 seconds"
  )
)

export const RestoreAdminBackup = Command.define("RestoreAdminBackup", {
  args: { file: Schema.String },
  messages: [Message.GotSettings],
  execute: ({ file }) =>
    Effect.flatMap(ApiClient, (api) => api.RestoreBackup({ file })).pipe(
      Effect.andThen(reloadSoon),
      Effect.as(toAdmin(AdminBackup.Message.Restored())),
      Effect.catch(adminFailed)
    )
})

export const SaveBoard = Command.define("SaveBoard", {
  args: { board: Board },
  messages: [Message.BoardSaved, Message.Failed],
  execute: ({ board }) =>
    asUser(BoardSteps.saveBoard({ boardId: board.id, name: board.name, tiles: board.tiles })).pipe(
      Effect.map((saved) => Message.BoardSaved({ board: saved })),
      Effect.catch(failed)
    )
})

export const FlushAndUpdate = Command.define("FlushAndUpdate", {
  messages: [Message.TelemetryFlushed],
  execute: Effect.flatMap(OtlpExporter.Flusher, (flusher) => flusher.flush).pipe(
    Effect.timeoutOption(Duration.seconds(2)),
    Effect.andThen(Effect.flatMap(AppVersion, (version) => version.takeUpdate)),
    Effect.as(Message.TelemetryFlushed())
  )
})

const pushState = (state: PushState, note?: string) =>
  Message.GotSettings({ message: Settings.Message.GotPushState({ state, note: Option.fromNullishOr(note) }) })

const pushNote = (note: string) => Message.GotSettings({ message: Settings.Message.GotPushNote({ note }) })

const refusals: { readonly [state in PushState]: string } = {
  checking: "Try again in a moment.",
  unsupported: "This browser can't show notifications. On an iPhone, open habits from its Home Screen icon.",
  off: "Notifications weren't allowed.",
  blocked: "Notifications are blocked. Allow them for habits in your phone's Settings, then try again.",
  on: "Notifications are on for this device."
}

export const CheckPush = Command.define("CheckPush", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const browser = yield* BrowserPush
    const api = yield* ApiClient
    const { state, subscription } = yield* browser.current
    const endpoint = Option.map(subscription, (found) => found.endpoint)

    const { key, known } = yield* api.GetPushKey(
      Option.match(endpoint, { onNone: () => ({}), onSome: (at) => ({ endpoint: at }) })
    )

    if (Option.isSome(subscription) && !known) yield* api.EnablePush(subscription.value)

    return Message.GotSettings({ message: Settings.Message.GotPushCheck({ state, key }) })
  }).pipe(Effect.catch((error) => Effect.succeed(pushState("unsupported", reason(error)))))
})

export const EnablePush = Command.define("EnablePush", {
  args: { key: Schema.String },
  messages: [Message.GotSettings],
  execute: Effect.fnUntraced(
    function* ({ key }) {
      const browser = yield* BrowserPush
      const api = yield* ApiClient
      const enabled = yield* browser.enable(key)

      if (enabled._tag === "Refused") return pushState(enabled.state, refusals[enabled.state])

      yield* api.EnablePush(enabled.subscription)

      return pushState("on", "Notifications are on for this device. Send a test to check.")
    },
    Effect.catch((error) => Effect.succeed(pushState("off", reason(error))))
  )
})

export const DisablePush = Command.define("DisablePush", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const browser = yield* BrowserPush
    const api = yield* ApiClient
    const endpoint = yield* browser.disable

    if (Option.isSome(endpoint)) yield* api.DisablePush({ endpoint: endpoint.value })

    return pushState("off", "Notifications are off for this device.")
  }).pipe(Effect.catch((error) => Effect.succeed(pushState("off", reason(error)))))
})

export const SendTestPush = Command.define("SendTestPush", {
  messages: [Message.GotSettings],
  execute: Effect.flatMap(ApiClient, (api) => api.SendTestNotification({})).pipe(
    Effect.map(({ devices }) =>
      pushNote(`Sent to ${devices} ${devices === 1 ? "device" : "devices"}. It should arrive in a few seconds.`)
    ),
    Effect.catch((error) => Effect.succeed(pushNote(reason(error))))
  )
})

export const CheckVersion = Command.define("CheckVersion", {
  messages: [Message.VersionChecked],
  execute: Effect.flatMap(AppVersion, (version) => version.check).pipe(Effect.as(Message.VersionChecked()))
})
