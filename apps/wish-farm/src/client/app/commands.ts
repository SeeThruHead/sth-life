import { Duration, Effect, Match, Option, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { OtlpExporter } from "effect/observability"
import * as Command from "foldkit/command"
import * as File from "foldkit/file"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as Demo from "@sth-life/framework/client/Demo.ts"
import * as SnapshotFormat from "@sth-life/framework/SnapshotFormat.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import { ApiTokenId, WishId } from "../../kernel/Ids.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { Request } from "../pages/setup/requests.ts"
import * as Setup from "../pages/setup/update.ts"
import { Message } from "./messages.ts"
import { PlanView } from "../../features/plan/contract.ts"
import { signedCents } from "../../kernel/Money.ts"

const reason = (error: unknown): string => {
  if (Schema.is(Schema.TaggedStruct("RpcClientError", {}))(error))
    return "The server can't be reached. Your last change may not be saved."
  if (Schema.is(Schema.Struct({ message: Schema.String }))(error) && error.message !== "") return error.message

  return "Something went wrong. Try again."
}

const failed = (error: unknown) => Effect.succeed(Message.Failed({ error: reason(error) }))

const isUnauthenticated = Schema.is(Schema.TaggedStruct("Unauthenticated", {}))

const fromServer = (error: unknown) =>
  isUnauthenticated(error) ? Message.SignedOut() : Message.Failed({ error: reason(error) })

export const LoadAll = Command.define("LoadAll", {
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: Effect.gen(function* () {
    const api = yield* ApiClient
    const local = yield* LocalStore
    const profile = yield* api.GetProfile({ withTokens: true })
    yield* local.use(profile.profile.userId)
    const [plan, forecast, budget] = yield* Effect.all(
      [api.GetPlan({}), api.GetForecast({}), api.GetBudgetConnection({})],
      { concurrency: 3 }
    )

    return Message.Loaded({ data: { profile, plan, forecast, budget } })
  }).pipe(Effect.catch((error) => Effect.succeed(fromServer(error))))
})

export const Authenticate = Command.define("Authenticate", {
  args: { mode: Auth.Mode, username: Schema.String, password: Schema.String, displayName: Schema.String },
  messages: [Message.GotAuth, Message.Authenticated],
  execute: (input) =>
    Effect.gen(function* () {
      const auth = yield* AuthClient
      yield* input.mode === "signup" ? auth.signUp(input) : auth.logIn(input)

      return Message.Authenticated()
    }).pipe(Effect.catch((error) => Effect.succeed(Message.GotAuth({ message: Auth.Message.Failed({ error }) }))))
})

export const LogOut = Command.define("LogOut", {
  messages: [Message.SignedOut],
  execute: Effect.flatMap(AuthClient, (auth) => auth.logOut).pipe(Effect.as(Message.SignedOut()))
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

export const RevokeToken = Command.define("RevokeToken", {
  args: { tokenId: ApiTokenId },
  messages: [Message.TokenRevoked, Message.Failed],
  execute: ({ tokenId }) =>
    Effect.flatMap(ApiClient, (api) => api.RevokeApiToken({ tokenId })).pipe(
      Effect.as(Message.TokenRevoked({ tokenId })),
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

export const ReadTravel = Command.define("ReadTravel", {
  messages: [Message.TravelRead],
  execute: Effect.map(TimeTravel, (travel) => Message.TravelRead({ travelling: travel.travelling }))
})

export const TravelTo = Command.define("TravelTo", {
  args: { to: Day },
  messages: [Message.Failed],
  execute: ({ to }) =>
    Effect.flatMap(TimeTravel, (travel) => travel.travelTo(to)).pipe(
      Effect.andThen(Effect.sync(() => globalThis.location.reload())),
      Effect.andThen(Effect.never),
      Effect.catchCause(() => Effect.succeed(Message.Failed({ error: "That didn't travel. Try again." })))
    )
})

export const CheckVersion = Command.define("CheckVersion", {
  messages: [Message.VersionChecked],
  execute: Effect.flatMap(AppVersion, (version) => version.refresh).pipe(Effect.as(Message.VersionChecked()))
})

export const ConnectBudget = Command.define("ConnectBudget", {
  args: { token: Schema.String },
  messages: [Message.BudgetConnected, Message.Failed],
  execute: ({ token }) =>
    Effect.gen(function* () {
      const api = yield* ApiClient
      const connection = yield* api.ConnectBudget({ token })
      const refreshed = yield* api.RefreshFromBudget({})

      return Message.BudgetConnected({ connection, refreshed })
    }).pipe(Effect.catch(failed))
})

export const RefreshBudget = Command.define("RefreshBudget", {
  messages: [Message.BudgetRefreshed, Message.Failed],
  execute: Effect.flatMap(ApiClient, (api) => api.RefreshFromBudget({})).pipe(
    Effect.map((refreshed) => Message.BudgetRefreshed({ refreshed })),
    Effect.catch(failed)
  )
})

export const SetAllocation = Command.define("SetAllocation", {
  args: { allocation: PlanView.fields.allocation },
  messages: [Message.PlanChanged, Message.Failed],
  execute: ({ allocation }) =>
    Effect.flatMap(ApiClient, (api) => api.SetAllocation(allocation)).pipe(
      Effect.as(Message.PlanChanged()),
      Effect.catch(failed)
    )
})

export const DisconnectBudget = Command.define("DisconnectBudget", {
  messages: [Message.BudgetDisconnected, Message.Failed],
  execute: Effect.flatMap(ApiClient, (api) => api.DisconnectBudget({})).pipe(
    Effect.as(Message.BudgetDisconnected()),
    Effect.catch(failed)
  )
})

const toAdmin = (message: AdminBackup.Message) => Message.GotSettings({ message: Settings.Message.Admin({ message }) })

const adminFailed = (error: unknown) => Effect.succeed(toAdmin(AdminBackup.Message.Failed({ reason: reason(error) })))

const wishFarmDatabase = SnapshotFormat.formatOf("wish-farm")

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
        AdminBackup.Message.GotBackup({ href: AdminBackup.hrefOf(file), fileName: AdminBackup.fileName("wish-farm") })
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
    const contents = yield* wishFarmDatabase.read(file)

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

const send = (request: Request) =>
  Effect.flatMap(ApiClient, (api) =>
    Match.valueTags(request, {
      CountCash: ({ _tag, ...input }) => api.CountCash({ ...input, cash: signedCents(input.cash) }),
      AddIncome: ({ _tag, ...input }) => api.AddIncome(input),
      ChangeIncome: ({ _tag, ...input }) => api.ChangeIncome(input),
      RemoveIncome: ({ _tag, ...input }) => api.RemoveIncome(input),
      AddExpense: ({ _tag, ...input }) => api.AddExpense(input),
      ChangeExpense: ({ _tag, newAmount, ...input }) =>
        api
          .ChangeExpense(input)
          .pipe(
            Effect.andThen(
              newAmount === null ? Effect.void : api.ChangeExpenseAmount({ expenseId: input.expenseId, ...newAmount })
            )
          ),
      RemoveExpense: ({ _tag, ...input }) => api.RemoveExpense(input),
      AddWish: ({ _tag, ...input }) => api.AddWish(input),
      ChangeWish: ({ _tag, ...input }) => api.ChangeWish(input),
      CloseWish: ({ _tag, ...input }) => api.CloseWish(input),
      ReorderWishes: ({ _tag, ...input }) => api.ReorderWishes(input)
    })
  )

export const ChangePlan = Command.define("ChangePlan", {
  args: { request: Request },
  messages: [Message.PlanChanged, Message.Failed],
  execute: ({ request }) => send(request).pipe(Effect.as(Message.PlanChanged()), Effect.catch(failed))
})

export const RememberDemoMode = Command.define("RememberDemoMode", {
  args: { on: Schema.Boolean },
  messages: [Message.DemoModeChanged],
  execute: ({ on }) => Demo.remember(on).pipe(Effect.as(Message.DemoModeChanged({ on })))
})

export const LoadCategories = Command.define("LoadCategories", {
  messages: [Message.GotSetup],
  execute: Effect.flatMap(ApiClient, (api) => api.GetBudgetCategories({})).pipe(
    Effect.orElseSucceed(() => []),
    Effect.map((categories) => Message.GotSetup({ message: Setup.Message.GotCategories({ categories }) }))
  )
})

export const PickPurchase = Command.define("PickPurchase", {
  args: { lineId: Schema.String, wishId: WishId },
  messages: [Message.BudgetRefreshed, Message.Failed],
  execute: ({ lineId, wishId }) =>
    Effect.flatMap(ApiClient, (api) =>
      api.PickPurchase({ lineId, wishId }).pipe(Effect.andThen(api.RefreshFromBudget({})))
    ).pipe(
      Effect.map((refreshed) => Message.BudgetRefreshed({ refreshed })),
      Effect.catch(failed)
    )
})
