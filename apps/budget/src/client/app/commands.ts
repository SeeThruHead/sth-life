import { Duration, Effect, Option, Schema } from "effect"
import { OtlpExporter } from "effect/observability"
import * as Command from "foldkit/command"
import * as File from "foldkit/file"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import * as Demo from "@sth-life/framework/client/Demo.ts"
import * as SnapshotFormat from "@sth-life/framework/SnapshotFormat.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import { ApiTokenId, BudgetId, PayeeId, ScheduledTransactionId } from "../../kernel/Ids.ts"
import { openStoreOf } from "../lib/budgets.ts"
import { Domain, PayeeIcon } from "../../features/transactions/View.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import { History } from "@sth-life/framework/client/api/History.ts"
import * as Panes from "@sth-life/framework/client/Panes.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Month } from "../../kernel/Month.ts"
import {
  AccountName,
  AccountType,
  BudgetName,
  openedAs,
  CategoryName,
  Cleared,
  Flag,
  GroupName,
  Placement,
  Repeat,
  Target
} from "../../features/transactions/View.ts"
import * as TransactionsSteps from "../../features/transactions/steps.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryGroupId, CategoryId, TransactionId } from "../../kernel/Ids.ts"
import * as MoneySteps from "../../features/money/steps.ts"
import { AutoAssign as AutoAssignKind, Move } from "../pages/budget/update.ts"
import { Milliunits } from "../../kernel/Money.ts"
import * as ConfigurationSteps from "../../features/configuration/steps.ts"
import * as Overview from "../../features/transactions/overview.ts"
import { Message } from "./messages.ts"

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

const asUser = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(LocalStore, (local) =>
    Effect.flatMap(local.user, (userId) => Effect.provideService(effect, Actor, Actor.of({ userId })))
  )

const budgetRead = (month: Option.Option<Month>) => asUser(Overview.budgetView(month))

const loadAll = Effect.gen(function* () {
  const api = yield* ApiClient
  const local = yield* LocalStore
  const [profile, ynab, budgets] = yield* Effect.all(
    [api.GetProfile({ withTokens: true }), api.GetYnabCopy({}), api.ListBudgets({})],
    { concurrency: 3 }
  )
  yield* local.use(profile.profile.userId, openStoreOf(budgets))
  const budget = yield* budgetRead(Option.none())

  return Message.Loaded({ data: { profile, ynab, budgets, budget } })
}).pipe(Effect.catch((error) => Effect.succeed(fromServer(error))))

export const LoadAll = Command.define("LoadAll", {
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: loadAll
})

const thenLoad = <E>(change: (api: ApiClient["Service"]) => Effect.Effect<unknown, E>) =>
  Effect.flatMap(ApiClient, change).pipe(
    Effect.andThen(loadAll),
    Effect.catch((error) => Effect.succeed(fromServer(error)))
  )

export const OpenBudget = Command.define("OpenBudget", {
  args: { budgetId: BudgetId },
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: ({ budgetId }) => thenLoad((api) => api.OpenBudget({ budgetId }))
})

export const NewBudget = Command.define("NewBudget", {
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: thenLoad((api) => api.NewBudget({}))
})

export const CopyBudget = Command.define("CopyBudget", {
  args: { name: BudgetName },
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: ({ name }) => thenLoad((api) => api.CopyBudget({ name }))
})

export const RenameBudget = Command.define("RenameBudget", {
  args: { name: BudgetName },
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: ({ name }) => thenLoad((api) => api.RenameBudget({ name }))
})

export const DeleteBudget = Command.define("DeleteBudget", {
  args: { budgetId: BudgetId },
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: ({ budgetId }) => thenLoad((api) => api.DeleteBudget({ budgetId }))
})

export const ReadBudget = Command.define("ReadBudget", {
  args: { month: Schema.Option(Month) },
  messages: [Message.BudgetRead, Message.Failed],
  execute: ({ month }) =>
    budgetRead(month).pipe(
      Effect.map((budget) => Message.BudgetRead({ budget })),
      Effect.catch(failed)
    )
})

const afterwards = (month: Option.Option<Month>) =>
  Effect.all({ budget: budgetRead(month), history: Effect.flatMap(History, (history) => history.standing) }).pipe(
    Effect.map(Message.Changed)
  )

const changed = <A, E, R>(change: Effect.Effect<A, E, R>, month: Option.Option<Month>) =>
  Effect.flatMap(History, (history) => history.record(asUser(change))).pipe(
    Effect.andThen(afterwards(month)),
    Effect.catch(failed)
  )

export const OpenAccount = Command.define("OpenAccount", {
  args: { name: AccountName, balance: Milliunits, type: AccountType, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ name, balance, type, month }) =>
    changed(ConfigurationSteps.openAccount({ name, ...openedAs(type), balance }), month)
})

export const MovePane = Command.define("MovePane", {
  args: { direction: Schema.Literals(["left", "right", "up", "down"]) },
  messages: [Message.Focused],
  execute: ({ direction }) => Panes.movePane(direction).pipe(Effect.as(Message.Focused()))
})

export const MoveItem = Command.define("MoveItem", {
  args: { step: Schema.Int },
  messages: [Message.Focused],
  execute: ({ step }) => Panes.moveItem(step).pipe(Effect.as(Message.Focused()))
})

export const OpenItem = Command.define("OpenItem", {
  messages: [Message.Focused],
  execute: Panes.openItem.pipe(Effect.as(Message.Focused()))
})

export const Undo = Command.define("Undo", {
  args: { month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month }) =>
    Effect.flatMap(History, (history) => history.undo).pipe(Effect.andThen(afterwards(month)), Effect.catch(failed))
})

export const Redo = Command.define("Redo", {
  args: { month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month }) =>
    Effect.flatMap(History, (history) => history.redo).pipe(Effect.andThen(afterwards(month)), Effect.catch(failed))
})

export const AddGroup = Command.define("AddGroup", {
  args: { name: GroupName, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ name, month }) => changed(ConfigurationSteps.addGroup({ name }), month)
})

export const AddCategory = Command.define("AddCategory", {
  args: { groupId: CategoryGroupId, name: CategoryName, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ groupId, name, month }) => changed(ConfigurationSteps.addCategory({ groupId, name }), month)
})

export const RenameCategory = Command.define("RenameCategory", {
  args: { categoryId: CategoryId, name: CategoryName, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ categoryId, name, month }) => changed(ConfigurationSteps.renameCategory({ categoryId, name }), month)
})

export const CloseAccount = Command.define("CloseAccount", {
  args: { accountId: AccountId, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ accountId, month }) => changed(ConfigurationSteps.closeAccount({ accountId }), month)
})

export const ReopenAccount = Command.define("ReopenAccount", {
  args: { accountId: AccountId, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ accountId, month }) => changed(ConfigurationSteps.reopenAccount({ accountId }), month)
})

export const SetCategoryHidden = Command.define("SetCategoryHidden", {
  args: { categoryId: CategoryId, hidden: Schema.Boolean, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ categoryId, hidden, month }) =>
    changed(ConfigurationSteps.setCategoryHidden({ categoryId, hidden }), month)
})

export const SetEnteredCleared = Command.define("SetEnteredCleared", {
  args: { cleared: Schema.Boolean, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ cleared, month }) => changed(ConfigurationSteps.setEnteredCleared({ cleared }), month)
})

export const MoveMoney = Command.define("MoveMoney", {
  args: { month: Month, move: Move, fromMonth: Schema.NullOr(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, move, fromMonth }) =>
    changed(MoneySteps.moveMoney({ month, ...move, ...(fromMonth === null ? {} : { fromMonth }) }), Option.some(month))
})

export const AutoAssign = Command.define("AutoAssign", {
  args: { month: Month, kind: AutoAssignKind, categoryIds: Schema.Array(CategoryId) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, kind, categoryIds }) =>
    changed(TransactionsSteps.autoAssign({ month, kind, categoryIds }), Option.some(month))
})

export const SetTarget = Command.define("SetTarget", {
  args: { categoryId: CategoryId, target: Schema.NullOr(Target), month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ categoryId, target, month }) => changed(ConfigurationSteps.setTarget({ categoryId, target }), month)
})

export const SnoozeTarget = Command.define("SnoozeTarget", {
  args: { categoryId: CategoryId, snoozed: Schema.NullOr(Month), month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ categoryId, snoozed, month }) =>
    changed(ConfigurationSteps.snoozeTarget({ categoryId, month: snoozed }), month)
})

export const Assign = Command.define("Assign", {
  args: { categoryId: CategoryId, month: Month, amount: Milliunits },
  messages: [Message.Changed, Message.Failed],
  execute: ({ categoryId, month, amount }) =>
    changed(MoneySteps.assignMoney({ categoryId, month, amount }), Option.some(month))
})

export const ScheduleEntry = Command.define("ScheduleEntry", {
  args: {
    accountId: AccountId,
    date: Day,
    payee: Schema.String,
    placement: Placement,
    memo: Schema.String,
    amount: Milliunits,
    flag: Flag,
    repeat: Repeat,
    month: Schema.Option(Month)
  },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, repeat, ...entry }) => changed(TransactionsSteps.scheduleEntry(entry, repeat), month)
})

export const EnterScheduled = Command.define("EnterScheduled", {
  args: { scheduleId: ScheduledTransactionId, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ scheduleId, month }) => changed(TransactionsSteps.enterScheduled({ scheduleId }), month)
})

export const ReconcileAccount = Command.define("ReconcileAccount", {
  args: { accountId: AccountId, balance: Milliunits, adjust: Schema.Boolean, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, ...reconciling }) => changed(TransactionsSteps.reconcileAccount(reconciling), month)
})

export const TransferEntry = Command.define("TransferEntry", {
  args: {
    accountId: AccountId,
    other: AccountId,
    date: Day,
    memo: Schema.String,
    amount: Milliunits,
    categoryId: Schema.NullOr(CategoryId),
    month: Schema.Option(Month)
  },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, ...entry }) => changed(TransactionsSteps.transferEntry(entry), month)
})

export const RecordEntry = Command.define("RecordEntry", {
  args: {
    accountId: AccountId,
    date: Day,
    payee: Schema.String,
    placement: Placement,
    memo: Schema.String,
    amount: Milliunits,
    flag: Flag,
    cleared: Schema.optionalKey(Schema.Boolean),
    month: Schema.Option(Month)
  },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, ...entry }) => changed(TransactionsSteps.recordEntry(entry), month)
})

export const PinPayee = Command.define("PinPayee", {
  args: { payeeId: PayeeId, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ payeeId, month }) => changed(TransactionsSteps.pinPayee({ payeeId }), month)
})

export const UnpinPayee = Command.define("UnpinPayee", {
  args: { payeeId: PayeeId, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ payeeId, month }) => changed(TransactionsSteps.unpinPayee({ payeeId }), month)
})

export const SetPayeeIcon = Command.define("SetPayeeIcon", {
  args: { payeeId: PayeeId, icon: Schema.NullOr(PayeeIcon), month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ payeeId, icon, month }) =>
    changed(TransactionsSteps.setPayeeIcon({ payeeId, icon }), month).pipe(
      Effect.tap(() => (icon?._tag === "Site" ? fetchIcons([icon.domain]) : Effect.void))
    )
})

const fetchIcons = (domains: ReadonlyArray<Domain>) =>
  Effect.flatMap(ApiClient, (api) => api.FetchSiteIcons({ domains })).pipe(Effect.ignore)

export const FetchSiteIcons = Command.define("FetchSiteIcons", {
  args: { domains: Schema.Array(Domain) },
  messages: [Message.IconsAsked],
  execute: ({ domains }) => fetchIcons(domains).pipe(Effect.as(Message.IconsAsked()))
})

export const EditEntry = Command.define("EditEntry", {
  args: {
    transactionId: TransactionId,
    date: Day,
    payee: Schema.String,
    placement: Placement,
    memo: Schema.String,
    amount: Milliunits,
    flag: Flag,
    month: Schema.Option(Month)
  },
  messages: [Message.Changed, Message.Failed],
  execute: ({ month, transactionId, ...entry }) => changed(TransactionsSteps.editEntry(transactionId, entry), month)
})

export const DeleteEntries = Command.define("DeleteEntries", {
  args: { transactionIds: Schema.NonEmptyArray(TransactionId), month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ transactionIds, month }) => changed(TransactionsSteps.deleteTransactions({ transactionIds }), month)
})

export const SetCleared = Command.define("SetCleared", {
  args: { transactionIds: Schema.NonEmptyArray(TransactionId), cleared: Cleared, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ transactionIds, cleared, month }) =>
    changed(TransactionsSteps.clearTransactions({ transactionIds, cleared: cleared !== "uncleared" }), month)
})

export const FlagEntries = Command.define("FlagEntries", {
  args: { transactionIds: Schema.NonEmptyArray(TransactionId), flag: Flag, month: Schema.Option(Month) },
  messages: [Message.Changed, Message.Failed],
  execute: ({ transactionIds, flag, month }) =>
    changed(TransactionsSteps.flagTransactions({ transactionIds, flag }), month)
})

export const CreateBudget = Command.define("CreateBudget", {
  args: { name: BudgetName },
  messages: [Message.BudgetRead, Message.Failed],
  execute: ({ name }) =>
    asUser(ConfigurationSteps.createBudget({ name })).pipe(
      Effect.andThen(budgetRead(Option.none())),
      Effect.map((budget) => Message.BudgetRead({ budget })),
      Effect.catch(failed)
    )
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

export const CheckVersion = Command.define("CheckVersion", {
  messages: [Message.VersionChecked],
  execute: Effect.flatMap(AppVersion, (version) => version.check).pipe(Effect.as(Message.VersionChecked()))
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

const toAdmin = (message: AdminBackup.Message) => Message.GotSettings({ message: Settings.Message.Admin({ message }) })

const adminFailed = (error: unknown) => Effect.succeed(toAdmin(AdminBackup.Message.Failed({ reason: reason(error) })))

const budgetDatabase = SnapshotFormat.formatOf("budget")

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
        AdminBackup.Message.GotBackup({ href: AdminBackup.hrefOf(file), fileName: AdminBackup.fileName("budget") })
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
    const contents = yield* budgetDatabase.read(file)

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

export const RememberDemoMode = Command.define("RememberDemoMode", {
  args: { on: Schema.Boolean },
  messages: [Message.DemoModeChanged],
  execute: ({ on }) => Demo.remember(on).pipe(Effect.as(Message.DemoModeChanged({ on })))
})

const ynabAfter = <E>(change: (api: ApiClient["Service"]) => Effect.Effect<unknown, E>) =>
  Effect.gen(function* () {
    const api = yield* ApiClient
    yield* change(api)

    return Message.YnabLoaded({ ynab: yield* api.GetYnabCopy({}) })
  }).pipe(Effect.catch(failed))

export const ConnectYnab = Command.define("ConnectYnab", {
  args: { token: Schema.String },
  messages: [Message.YnabLoaded, Message.Failed],
  execute: ({ token }) => ynabAfter((api) => api.ConnectYnab({ token }))
})

export const StartYnabCopy = Command.define("StartYnabCopy", {
  messages: [Message.YnabLoaded, Message.Failed],
  execute: ynabAfter((api) => api.StartYnabCopy({}))
})

export const SyncFromYnab = Command.define("SyncFromYnab", {
  messages: [Message.YnabLoaded, Message.Failed],
  execute: ynabAfter((api) => api.SyncFromYnab({}))
})

export const NotYet = Command.define("NotYet", {
  messages: [Message.Failed],
  execute: Effect.succeed(Message.Failed({ error: "That isn't connected yet." }))
})
