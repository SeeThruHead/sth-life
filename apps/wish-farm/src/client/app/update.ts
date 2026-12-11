import { Option } from "effect"
import type { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import { pickedDay } from "@sth-life/framework/TimeTravelContract.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import type { OtlpExporter } from "effect/observability"
import { applyPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { ApiClient } from "../api/ApiClient.ts"
import type { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import type { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import type { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import type { SecureRandom } from "effect/crypto"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { requestOf } from "../pages/setup/requests.ts"
import * as Setup from "../pages/setup/update.ts"
import type { Refreshed } from "../../features/budget/contract.ts"
import * as Commands from "./commands.ts"
import { Message } from "./messages.ts"
import { ready } from "./model.ts"
import type { Data, Model, Ready } from "./model.ts"

export type Phone =
  | ApiClient
  | AuthClient
  | AppVersion
  | LocalStore
  | SecureRandom.SecureRandom
  | OtlpExporter.Flusher
  | TimeTravel

export type Return = Update.Return<Model, Message, Phone>

type Step = {
  readonly session: Ready
  readonly commands?: Update.Commands<Message, Phone>
}

const signedOut = (model: Model): Return => ({
  model: { ...model, session: { _tag: "SignedOut", auth: Auth.initial } }
})

const onReady = (model: Model, step: (session: Ready) => Step): Return => {
  if (model.session._tag !== "Ready") return { model }
  const next = step(model.session)

  return { model: { ...model, session: next.session }, commands: next.commands ?? [] }
}

const withData = (session: Ready, change: (data: Data) => Data): Ready => ({ ...session, data: change(session.data) })

const loaded = (model: Model, data: Data): Return => ({
  model: {
    ...model,
    notice: Option.none(),
    offline: false,
    session: model.session._tag === "Ready" ? { ...model.session, data } : ready(data)
  },
  commands: [Commands.LoadRewards(), ...(model.session._tag === "Ready" ? [] : [Commands.CheckAdmin()])]
})

const auth = (model: Model, message: Auth.Message): Return => {
  if (model.session._tag !== "SignedOut") return { model }
  const next = Auth.update(model.session.auth, message)
  const session = { _tag: "SignedOut" as const, auth: next.model }

  if (next.outMessage === undefined) return { model: { ...model, session } }

  return { model: { ...model, session }, commands: [Commands.Authenticate(next.outMessage)] }
}

const withPreferences = (data: Data, patch: PreferencesPatch): Data => ({
  ...data,
  profile: {
    ...data.profile,
    profile: { ...data.profile.profile, preferences: applyPatch(data.profile.profile.preferences, patch) }
  }
})

const plan = (model: Model, message: PlanUi.Message): Return => {
  if (model.session._tag !== "Ready") return { model }
  const session = model.session
  const next = PlanUi.update(session.ui.plan, message)
  const lifted = Command.mapMessages(next.commands, (each) => Message.GotPlan({ message: each }))
  const commands = [...lifted, ...(next.outMessage === undefined ? [] : [Commands.PickPurchase(next.outMessage)])]

  if (next.model === session.ui.plan) return { model, commands }

  return { model: { ...model, session: { ...session, ui: { ...session.ui, plan: next.model } } }, commands }
}

const setupCommand = (outMessage: Setup.OutMessage, session: Ready) =>
  outMessage._tag === "LoadCategories"
    ? Commands.LoadCategories()
    : Commands.ChangePlan({ request: requestOf(outMessage, session.data.plan) })

const setup = (session: Ready, message: Setup.Message): Step => {
  const next = Setup.update(session.ui.setup, message, {
    plan: session.data.plan,
    today: session.data.plan.today,
    connected: session.data.budget !== null
  })

  const base: Ready = { ...session, ui: { ...session.ui, setup: next.model } }

  if (next.outMessage === undefined) return { session: base }

  return { session: base, commands: [setupCommand(next.outMessage, session)] }
}

const reported = (session: Ready, refreshed: Refreshed): Step => ({
  session: settings(
    session,
    Settings.Message.ReceivedBudgetReport({
      text: Settings.reportOf(refreshed),
      targets: Settings.targetLinesOf(refreshed)
    })
  ).session,
  commands: [Commands.LoadAll()]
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
    ConnectBudget: ({ token }) => ({ session: base, commands: [Commands.ConnectBudget({ token })] }),
    RefreshBudget: () => ({ session: base, commands: [Commands.RefreshBudget()] }),
    DisconnectBudget: () => ({ session: base, commands: [Commands.DisconnectBudget()] }),
    SetAllocation: ({ allocation }) => ({
      session: withData(base, (data) => ({ ...data, plan: { ...data.plan, allocation } })),
      commands: [Commands.SetAllocation({ allocation })]
    }),
    Admin: ({ request }) => ({ session: base, commands: [adminCommand(request)] }),
    ChoseDemoMode: ({ on }) => ({ session: base, commands: [Commands.RememberDemoMode({ on })] })
  })
}

const pickedTravel = (model: Model, text: string): Return => {
  if (model.session._tag !== "Ready") return { model }
  const to = pickedDay(text, model.session.data.plan.today)

  return to === null ? { model } : { model, commands: [Commands.TravelTo({ to })] }
}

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
    TravelRead: ({ travelling }) => ({ model: { ...model, travelling } }),
    ToggledTravel: () => ({ model: { ...model, travelOpen: !model.travelOpen } }),
    ChoseTravel: ({ to }) => ({ model, commands: [Commands.TravelTo({ to })] }),
    PickedTravelDate: ({ text }) => pickedTravel(model, text),
    Ticked: () => ({ model, commands: [Commands.CheckVersion()] }),
    DemoModeChanged: ({ on }) => ({ model: { ...model, demo: on } }),
    Authenticated: () => ({ model: { ...model, session: { _tag: "Loading" } }, commands: [Commands.LoadAll()] }),
    Failed: ({ error }) => ({
      model: { ...model, notice: Option.some(error) },
      commands: model.session._tag === "Ready" ? [Commands.LoadAll()] : []
    }),
    DismissedNotice: () => ({ model: { ...model, notice: Option.none() } }),
    Navigated: ({ page }) => onReady(model, (session) => ({ session: { ...session, page } })),
    GotAuth: ({ message: child }) => auth(model, child),
    GotPlan: ({ message: child }) => plan(model, child),
    GotSetup: ({ message: child }) => onReady(model, (session) => setup(session, child)),
    GotSettings: ({ message: child }) => onReady(model, (session) => settings(session, child)),
    RewardsLoaded: ({ overview }) =>
      onReady(model, (session) => ({ session: { ...session, ui: { ...session.ui, rewards: overview } } })),
    PlanChanged: () => ({ model, commands: [Commands.LoadAll()] }),
    ConnectionChanged: ({ online }) => ({ model: { ...model, offline: !online } }),
    DismissedOffline: () => ({ model: { ...model, offline: false } }),
    PreferencesSaved: ({ preferences }) =>
      onReady(model, (session) => ({ session: withData(session, (data) => withPreferences(data, preferences)) })),
    TokenCreated: ({ secret, token }) =>
      onReady(model, (session) => {
        const withToken = withData(session, (data) => ({
          ...data,
          profile: { ...data.profile, tokens: [...data.profile.tokens, token] }
        }))

        return settings(withToken, Settings.Message.ReceivedSecret({ secret }))
      }),
    TokenRevoked: () => ({ model }),
    BudgetConnected: ({ connection, refreshed }) =>
      onReady(model, (session) =>
        reported(
          withData(session, (data) => ({ ...data, budget: connection })),
          refreshed
        )
      ),
    BudgetRefreshed: ({ refreshed }) => onReady(model, (session) => reported(session, refreshed)),
    BudgetDisconnected: () =>
      onReady(model, (session) => ({
        session: settings(
          withData(session, (data) => ({ ...data, budget: null })),
          Settings.Message.ReceivedBudgetReport({
            text: "Disconnected from YNAB. The plan keeps what it last pulled in.",
            targets: []
          })
        ).session
      }))
  })

export const init = (model: Model): Return => ({ model, commands: [Commands.LoadAll(), Commands.ReadTravel()] })
