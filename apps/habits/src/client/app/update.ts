import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { Option } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import type { OtlpExporter } from "effect/observability"
import type { Board } from "@sth-life/habits-domain/dashboards/Board.ts"
import { dailyLimit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { applyPatch } from "@sth-life/habits-domain/settings/Preferences.ts"
import type { PreferencesPatch } from "@sth-life/habits-domain/settings/Preferences.ts"
import type { HabitId } from "@sth-life/habits-domain/Ids.ts"
import type { ApiClient } from "../api/ApiClient.ts"
import type { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import type { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import type { BrowserPush } from "../api/BrowserPush.ts"
import type { LocalLog } from "../api/LocalLog.ts"
import type { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import type { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import type { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import type { Tracking } from "../../domains/tracking/Tracking.ts"
import type { Today as Days } from "@sth-life/kernel/Today.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { SecureRandom } from "effect/crypto"
import { adjust, countOn } from "@sth-life/habits-domain/tracking/DayCount.ts"
import * as Log from "@sth-life/habits-domain/tracking/Log.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Dashboard from "../pages/dashboard/update.ts"
import * as Habits from "../pages/habits/update.ts"
import * as Progress from "../pages/progress/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as TodayProps from "../pages/today/props.ts"
import * as Today from "../pages/today/update.ts"
import { deferringFor } from "../lib/progress.ts"
import * as Commands from "./commands.ts"
import { Message } from "./messages.ts"
import { isWide, ready } from "./model.ts"
import type { Data, Model, Ready } from "./model.ts"

export type Phone =
  | ApiClient
  | AuthClient
  | AppVersion
  | BrowserPush
  | LocalLog
  | LocalStore
  | Catalogue
  | Tracking
  | Dashboards
  | Days
  | SecureRandom.SecureRandom
  | OtlpExporter.Flusher

export type Return = Update.Return<Model, Message, Phone>

type Step = {
  readonly session: Ready
  readonly commands?: Update.Commands<Message, Phone>
}

const signedOut = (model: Model): Return => ({
  model: { ...model, session: { _tag: "SignedOut", auth: Auth.initial } }
})

const isUnchanged = (session: Ready, next: Step): boolean => {
  if (next.session !== session) return false

  return (next.commands ?? []).length === 0
}

const onReady = (model: Model, step: (session: Ready) => Step): Return => {
  if (model.session._tag !== "Ready") return { model }
  const next = step(model.session)

  if (isUnchanged(model.session, next)) return { model }

  return { model: { ...model, session: next.session }, commands: next.commands ?? [] }
}

const withData = (session: Ready, change: (data: Data) => Data): Ready => ({ ...session, data: change(session.data) })

const limitOf = (session: Ready, habitId: HabitId): number => {
  const habit = session.data.catalogue.habits.find((candidate) => candidate.id === habitId)

  return habit === undefined ? 0 : dailyLimit(habit)
}

const shownDay = (session: Ready): Day => Today.shown(session.ui.today, TodayProps.boundsOf(session.data))

const heldOnAvoided = (session: Ready, habitId: HabitId): Log.Press =>
  Log.holdOnAvoided(countOn(session.data.counts.counts, habitId, shownDay(session)))

const tapped = (session: Ready, habitId: HabitId, press: Log.Press, today = session.data.counts.today): Step => {
  const current = countOn(session.data.counts.counts, habitId, today)

  if (!Log.allows(press, current, limitOf(session, habitId))) return { session }
  const undo = press === "undo"

  return {
    session: withData(session, (data) => ({
      ...data,
      counts: { ...data.counts, counts: adjust(data.counts.counts, habitId, today, undo ? -1 : 1) }
    })),
    commands: [Commands.Tap({ habitId, forDay: today, undo })]
  }
}

const deferredIn = (data: Data) => data.counts.deferred ?? []

const cycled = (session: Ready, habitId: HabitId, withdraw: ReadonlyArray<HabitId>): Step => ({
  session: withData(session, (data) => ({
    ...data,
    counts: {
      ...data.counts,
      deferred: deferredIn(data).filter((each) => !withdraw.includes(each.habitId) || each.day !== data.counts.today)
    }
  })),
  commands: [Commands.Defer({ habitId, undo: false })]
})

const deferral = (session: Ready, habitId: HabitId, undo: boolean): Step => ({
  session: withData(session, (data) => {
    const others = deferredIn(data).filter((each) => each.habitId !== habitId || each.day !== data.counts.today)

    return {
      ...data,
      counts: { ...data.counts, deferred: undo ? others : [...others, { habitId, day: data.counts.today }] }
    }
  }),
  commands: [Commands.Defer({ habitId, undo })]
})

const deferred = (session: Ready, habitId: HabitId): Step => {
  const outcome = deferringFor(session.data.counts, session.data.catalogue, habitId)

  if (outcome._tag === "Blocked") return { session, commands: [Commands.Defer({ habitId, undo: false })] }

  if (outcome._tag === "Defer") return deferral(session, habitId, false)

  return cycled(session, habitId, outcome.withdraw)
}

const stored = (model: Model, fresh: Pick<Data, "catalogue" | "counts" | "boards">): Return =>
  onReady(model, (session) => ({ session: withData(session, (data) => ({ ...data, ...fresh })) }))

const loaded = (model: Model, data: Data): Return => ({
  model: {
    ...model,
    notice: Option.none(),
    offline: false,
    session: model.session._tag === "Ready" ? { ...model.session, data } : ready(data, isWide(model))
  },
  commands: [
    Commands.LoadRewards(),
    ...(model.session._tag === "Ready" ? [] : [Commands.CheckPush(), Commands.CheckAdmin()])
  ]
})

const auth = (model: Model, message: Auth.Message): Return => {
  if (model.session._tag !== "SignedOut") return { model }
  const next = Auth.update(model.session.auth, message)
  const session = { _tag: "SignedOut" as const, auth: next.model }

  if (next.outMessage === undefined) return { model: { ...model, session } }

  return { model: { ...model, session }, commands: [Commands.Authenticate(next.outMessage)] }
}

const isQuiet = (session: Ready, next: Today.Return): boolean => {
  if (next.model !== session.ui.today) return false

  if (next.outMessage !== undefined) return false

  return (next.commands ?? []).length === 0
}

const today = (session: Ready, message: Today.Message): Step => {
  const next = Today.update(session.ui.today, message, TodayProps.boundsOf(session.data))
  const commands = Command.mapMessages(next.commands, (lifted) => Message.GotToday({ message: lifted }))

  if (isQuiet(session, next)) return { session }
  const base: Ready = { ...session, ui: { ...session.ui, today: next.model } }

  if (next.outMessage === undefined) return { session: base, commands }

  return Today.OutMessage.match<Step>(next.outMessage, {
    Logged: ({ id }) => withCommands(tapped(base, id, "log", shownDay(base)), commands),
    Undone: ({ id }) => withCommands(tapped(base, id, "undo", shownDay(base)), commands),
    Slipped: ({ id }) => withCommands(tapped(base, id, heldOnAvoided(base, id), shownDay(base)), commands),
    Deferred: ({ id }) => withCommands(deferred(base, id), commands),
    Undeferred: ({ id }) => withCommands(deferral(base, id, true), commands),
    OpenHabit: ({ id }) => ({
      session: {
        ...base,
        page: "habits",
        ui: {
          ...base.ui,
          habits: Habits.update(base.ui.habits, Habits.Message.OpenedHabit({ id }), context(base)).model
        }
      },
      commands
    }),
    AddHabit: () => ({
      session: {
        ...base,
        page: "habits",
        ui: { ...base.ui, habits: Habits.update(base.ui.habits, Habits.Message.StartedNew(), context(base)).model }
      },
      commands
    })
  })
}

const thenReload = (step: Step): Step => ({
  session: step.session,
  commands: [...(step.commands ?? []), Commands.LoadAll()]
})

const withCommands = (step: Step, commands: Update.Commands<Message>): Step => ({
  session: step.session,
  commands: [...commands, ...(step.commands ?? [])]
})

const context = (session: Ready): Habits.Context => ({
  habits: session.data.catalogue.habits,
  categories: session.data.catalogue.categories,
  groups: session.data.catalogue.groups,
  today: session.data.counts.today
})

const habits = (session: Ready, message: Habits.Message): Step => {
  const next = Habits.update(session.ui.habits, message, context(session))
  const base: Ready = { ...session, ui: { ...session.ui, habits: next.model } }

  if (next.outMessage === undefined) return { session: base }

  return Habits.OutMessage.match<Step>(next.outMessage, {
    CreateHabit: ({ config }) => ({
      session: base,
      commands: [Commands.SaveHabit({ save: { _tag: "Create", config } })]
    }),
    UpdateHabit: ({ habitId, patch }) => ({
      session: base,
      commands: [Commands.SaveHabit({ save: { _tag: "Update", habitId, patch } })]
    }),
    LogToday: ({ habitId }) => tapped(base, habitId, "log"),
    ArchiveHabit: ({ habitId }) => ({
      session: withData(base, (data) => ({
        ...data,
        catalogue: { ...data.catalogue, habits: data.catalogue.habits.filter((habit) => habit.id !== habitId) }
      })),
      commands: [Commands.ArchiveHabit({ habitId })]
    }),
    CreateCategory: ({ fields }) => ({ session: base, commands: [Commands.CreateCategory({ fields })] }),
    SaveGroup: ({ groupId, fields }) => ({ session: base, commands: [Commands.SaveGroup({ groupId, fields })] }),
    RemoveGroup: ({ groupId }) => ({
      session: withData(base, (data) => ({
        ...data,
        catalogue: { ...data.catalogue, groups: data.catalogue.groups.filter((group) => group.id !== groupId) }
      })),
      commands: [Commands.RemoveGroup({ groupId })]
    }),
    StartReward: ({ habitId, amount }) => ({ session: base, commands: [Commands.StartReward({ habitId, amount })] }),
    ChangeReward: ({ rewardId, amount }) => ({
      session: base,
      commands: [Commands.ChangeReward({ rewardId, amount })]
    }),
    StopReward: ({ rewardId }) => ({ session: base, commands: [Commands.StopReward({ rewardId })] })
  })
}

const withPreferences = (data: Data, patch: PreferencesPatch): Data => ({
  ...data,
  profile: {
    ...data.profile,
    profile: { ...data.profile.profile, preferences: applyPatch(data.profile.profile.preferences, patch) }
  }
})

const adminCommand = (request: AdminBackup.Request) =>
  AdminBackup.Request.match(request, {
    BackUp: () => Commands.BackUpNow(),
    Choose: () => Commands.ChooseAdminBackup(),
    Restore: ({ file }) => Commands.RestoreAdminBackup({ file })
  })

const settings = (session: Ready, message: Settings.Message): Step => {
  const next = Settings.update(session.ui.settings, message, session.data.profile.profile.preferences)
  const base: Ready = { ...session, ui: { ...session.ui, settings: next.model } }

  if (next.outMessage === undefined) return { session: base }

  return Settings.OutMessage.match<Step>(next.outMessage, {
    UpdatePreferences: ({ patch }) => ({
      session: withData(base, (data) => withPreferences(data, patch)),
      commands: [Commands.SavePreferences({ patch })]
    }),
    CreateToken: ({ name }) => ({ session: base, commands: [Commands.CreateToken({ name })] }),
    RevokeToken: ({ id }) => ({
      session: withData(base, (data) => ({
        ...data,
        profile: { ...data.profile, tokens: data.profile.tokens.filter((token) => token.id !== id) }
      })),
      commands: [Commands.RevokeToken({ tokenId: id })]
    }),
    LogOut: () => ({ session: base, commands: [Commands.LogOut()] }),
    EnablePush: ({ key }) => ({ session: base, commands: [Commands.EnablePush({ key })] }),
    DisablePush: () => ({ session: base, commands: [Commands.DisablePush()] }),
    SendTestPush: () => ({ session: base, commands: [Commands.SendTestPush()] }),
    ExportBackup: () => ({ session: base, commands: [Commands.ExportBackup()] }),
    ChooseBackup: () => ({ session: base, commands: [Commands.ChooseBackup()] }),
    RestoreBackup: ({ file }) => ({ session: base, commands: [Commands.RestoreBackup({ file })] }),
    Admin: ({ request }) => ({ session: base, commands: [adminCommand(request)] })
  })
}

export const currentBoard = (session: Ready): Option.Option<Board> =>
  Option.orElse(
    Option.flatMap(session.board, (id) => Option.fromNullishOr(session.data.boards.find((board) => board.id === id))),
    () => Option.fromNullishOr(session.data.boards[0])
  )

const replaceBoard = (data: Data, board: Board): Data => ({
  ...data,
  boards: data.boards.map((existing) => (existing.id === board.id ? board : existing))
})

const dashboard = (session: Ready, message: Dashboard.Message): Step =>
  Option.match(currentBoard(session), {
    onNone: () => ({ session }),
    onSome: (board) => {
      const next = Dashboard.update(session.ui.dashboard, message, board)
      const base: Ready = { ...session, ui: { ...session.ui, dashboard: next.model } }

      if (next.outMessage === undefined) return { session: base }

      return Dashboard.OutMessage.match<Step>(next.outMessage, {
        SaveBoard: ({ board: saved }) => ({
          session: withData(base, (data) => replaceBoard(data, saved)),
          commands: [Commands.SaveBoard({ board: saved })]
        }),
        Logged: ({ id }) => tapped(base, id, "log"),
        Undone: ({ id }) => tapped(base, id, "undo")
      })
    }
  })

const upsert = <A extends { readonly id: string }>(items: ReadonlyArray<A>, item: A): ReadonlyArray<A> =>
  items.some((existing) => existing.id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item]

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    Resized: ({ width }) => ({ model: { ...model, width } }),
    Loaded: ({ data }) => loaded(model, data),
    SignedOut: () => signedOut(model),
    Hidden: () => ({ model, commands: [Commands.FlushAndUpdate()] }),
    TelemetryFlushed: () => ({ model }),
    Resumed: () => ({
      model,
      commands: [Commands.CheckVersion(), ...(model.session._tag === "Ready" ? [Commands.LoadAll()] : [])]
    }),
    VersionChecked: () => ({ model }),
    Ticked: () => ({ model, commands: [Commands.CheckVersion()] }),
    Authenticated: () => ({ model: { ...model, session: { _tag: "Loading" } }, commands: [Commands.LoadAll()] }),
    Failed: ({ error }) => ({
      model: { ...model, notice: Option.some(error) },
      commands: model.session._tag === "Ready" ? [Commands.LoadAll()] : []
    }),
    Refused: ({ reason }) => ({ model: { ...model, notice: Option.some(reason) } }),
    RefusedChange: ({ reason }) => ({
      model: { ...model, notice: Option.some(reason) },
      commands: model.session._tag === "Ready" ? [Commands.LoadAll()] : []
    }),
    DismissedNotice: () => ({ model: { ...model, notice: Option.none() } }),
    Navigated: ({ page, board }) =>
      onReady(model, (session) => ({
        session: { ...session, page, board: board === null ? session.board : Option.some(board) }
      })),
    GotAuth: ({ message: child }) => auth(model, child),
    GotToday: ({ message: child }) => onReady(model, (session) => today(session, child)),
    GotProgress: ({ message: child }) =>
      onReady(model, (session) => ({
        session: { ...session, ui: { ...session.ui, progress: Progress.update(session.ui.progress, child).model } }
      })),
    GotHabits: ({ message: child }) => onReady(model, (session) => habits(session, child)),
    GotSettings: ({ message: child }) =>
      onReady(model, (session) =>
        child._tag === "Restored" ? thenReload(settings(session, child)) : settings(session, child)
      ),
    RewardsLoaded: ({ overview }) =>
      onReady(model, (session) => ({ session: { ...session, ui: { ...session.ui, rewards: overview } } })),
    RewardsChanged: () => ({ model, commands: [Commands.LoadRewards()] }),
    GotDashboard: ({ message: child }) => onReady(model, (session) => dashboard(session, child)),
    StoreChanged: ({ catalogue, counts, boards }) => stored(model, { catalogue, counts, boards }),
    ConnectionChanged: ({ online }) => ({ model: { ...model, offline: !online } }),
    LoadedOffline: ({ data }) => {
      const next = loaded(model, data)

      return { ...next, model: { ...next.model, offline: true } }
    },
    DismissedOffline: () => ({ model: { ...model, offline: false } }),
    HabitSaved: ({ habit }) =>
      onReady(model, (session) => ({
        session: withData(session, (data) => ({
          ...data,
          catalogue: { ...data.catalogue, habits: upsert(data.catalogue.habits, habit) }
        }))
      })),
    HabitArchived: () => ({ model }),
    CategoryCreated: ({ category }) =>
      onReady(model, (session) =>
        habits(
          withData(session, (data) => ({
            ...data,
            catalogue: { ...data.catalogue, categories: upsert(data.catalogue.categories, category) }
          })),
          Habits.Message.CategoryAdded({ id: category.id, hue: category.hue })
        )
      ),
    GroupSaved: ({ group }) =>
      onReady(model, (session) => ({
        session: withData(session, (data) => ({
          ...data,
          catalogue: { ...data.catalogue, groups: upsert(data.catalogue.groups, group) }
        }))
      })),
    GroupRemoved: () => ({ model }),
    PreferencesSaved: ({ preferences }) =>
      onReady(model, (session) => ({ session: withData(session, (data) => withPreferences(data, preferences)) })),
    TokenCreated: ({ secret, token }) =>
      onReady(model, (session) => {
        const withToken = withData(session, (data) => ({
          ...data,
          profile: { ...data.profile, tokens: upsert(data.profile.tokens, token) }
        }))

        return settings(withToken, Settings.Message.ReceivedSecret({ secret }))
      }),
    TokenRevoked: () => ({ model }),
    BoardSaved: ({ board }) =>
      onReady(model, (session) => ({ session: withData(session, (data) => replaceBoard(data, board)) }))
  })

export const init = (model: Model): Return => ({ model, commands: [Commands.LoadAll()] })
