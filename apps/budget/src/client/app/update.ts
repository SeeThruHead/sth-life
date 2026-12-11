import { Array, Option } from "effect"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import type { Update } from "foldkit"
import type { OtlpExporter } from "effect/observability"
import { applyPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { PreferencesPatch } from "@sth-life/framework/identity/Preferences.ts"
import type { ApiClient } from "../api/ApiClient.ts"
import type { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import type { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import type { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import type { SecureRandom } from "effect/crypto"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import type { Today } from "@sth-life/kernel/Today.ts"
import type { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import type { History } from "@sth-life/framework/client/api/History.ts"
import { pickedDay } from "@sth-life/framework/TimeTravelContract.ts"
import { addMonths } from "../../kernel/Month.ts"
import { milliunits } from "../../kernel/Money.ts"
import { guessedSite, repeatOf, splitLineOf } from "../../features/transactions/View.ts"
import type { Domain, Placement } from "../../features/transactions/View.ts"
import { AccountId } from "../../kernel/Ids.ts"
import type { TransactionId } from "../../kernel/Ids.ts"
import { shownEntries } from "./palette.ts"
import type { Month } from "../../kernel/Month.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import type { Configuration } from "../../domains/configuration/Configuration.ts"
import type { Transactions } from "../../domains/transactions/Transactions.ts"
import * as AccountProps from "../pages/account/props.ts"
import * as AccountUi from "../pages/account/update.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import * as EntryUi from "../pages/entry/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as ShellUi from "../pages/shell/update.ts"
import * as BalancesUi from "../pages/balances/update.ts"
import * as SpendingUi from "../pages/spending/update.ts"
import * as NetWorthUi from "../pages/networth/update.ts"
import * as IncomeExpenseUi from "../pages/reports/update.ts"
import * as Start from "../pages/start/update.ts"
import * as Commands from "./commands.ts"
import { Message } from "./messages.ts"
import { entrySaving, ready, shownMonth } from "./model.ts"
import type { BudgetData, Data, Destination, Model, Ready } from "./model.ts"

export type Phone =
  | ApiClient
  | AuthClient
  | AppVersion
  | LocalStore
  | SecureRandom.SecureRandom
  | OtlpExporter.Flusher
  | Configuration
  | Transactions
  | Today
  | TimeTravel
  | History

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
    offline: false,
    session: model.session._tag === "Ready" ? { ...model.session, data } : ready(data)
  },
  commands: model.session._tag === "Ready" ? [] : [Commands.CheckAdmin()]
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
    Admin: ({ request }) => ({ session: base, commands: [adminCommand(request)] }),
    ChoseDemoMode: ({ on }) => ({ session: base, commands: [Commands.RememberDemoMode({ on })] }),
    SetEnteredCleared: ({ cleared }) => ({
      session: withData(base, (data) => ({
        ...data,
        budget: Option.map(data.budget, (budget) => ({ ...budget, enteredCleared: cleared }))
      })),
      commands: [
        Commands.SetEnteredCleared({
          cleared,
          month: Option.map(base.data.budget, (budget) => budget.month.month)
        })
      ]
    }),
    ConnectYnab: ({ token }) => ({ session: base, commands: [Commands.ConnectYnab({ token })] }),
    StartYnabCopy: () => ({ session: base, commands: [Commands.StartYnabCopy()] }),
    TravelTo: ({ to }) => ({ session: base, commands: [Commands.TravelTo({ to })] }),
    SyncFromYnab: () => ({ session: base, commands: [Commands.SyncFromYnab()] }),
    RenameBudget: ({ name }) => ({ session: base, commands: [Commands.RenameBudget({ name })] }),
    CopyBudget: ({ name }) => ({
      session: navigated(base, { _tag: "Budget" }),
      commands: [Commands.CopyBudget({ name })]
    }),
    DeleteBudget: () => ({
      session: navigated(base, { _tag: "Budget" }),
      commands: [Commands.DeleteBudget({ budgetId: base.data.budgets.open })]
    })
  })
}

const withUi = (session: Ready, change: (ui: Ready["ui"]) => Ready["ui"]): Ready => ({
  ...session,
  ui: change(session.ui)
})

const notYet: Update.Commands<Message, Phone> = [Commands.NotYet()]

const accountShown = (session: Ready): Option.Option<AccountId> =>
  session.at._tag === "Account" ? Option.some(session.at.accountId) : Option.none()

const withEntry = (session: Ready, next: Option.Option<EntryUi.Model>): Ready =>
  withUi(session, (ui) => ({ ...ui, entry: next }))

const iconsToFetch = (budget: BudgetData, payee: string): ReadonlyArray<Domain> =>
  Option.toArray(guessedSite(payee)).filter((domain) => !budget.siteIcons.some((icon) => icon.domain === domain))

const fetchingFor = (budget: BudgetData, payee: string) => {
  const domains = iconsToFetch(budget, payee)

  return domains.length === 0 ? [] : [Commands.FetchSiteIcons({ domains })]
}

const entryOut = (session: Ready, out: EntryUi.OutMessage, budget: BudgetData, month: Option.Option<Month>): Step =>
  EntryUi.OutMessage.match<Step>(out, {
    Record: (recorded) => ({
      session,
      commands: [
        ...fetchingFor(budget, recorded.payee),
        Commands.RecordEntry({
          accountId: recorded.accountId,
          date: recorded.date,
          payee: recorded.payee,
          placement: recorded.placement,
          memo: recorded.memo,
          amount: recorded.amount,
          cleared: recorded.cleared,
          flag: "none",
          month
        })
      ]
    }),
    Pin: ({ payeeId }) => ({ session, commands: [Commands.PinPayee({ payeeId, month })] }),
    Unpin: ({ payeeId }) => ({ session, commands: [Commands.UnpinPayee({ payeeId, month })] }),
    SetIcon: ({ payeeId, icon }) => ({ session, commands: [Commands.SetPayeeIcon({ payeeId, icon, month })] }),
    FetchIcons: ({ domains }) => ({ session, commands: [Commands.FetchSiteIcons({ domains })] }),
    Close: () => ({ session: withEntry(session, Option.none()) })
  })

const entryStep = (session: Ready, message: EntryUi.Message): Step => {
  const open = Option.all({ ui: session.ui.entry, budget: session.data.budget })

  if (Option.isNone(open)) return { session }
  const { ui, budget } = open.value
  const next = EntryUi.update(ui, message, { budget, accountId: accountShown(session) })
  const moved = withEntry(session, Option.some(next.model))

  return next.outMessage === undefined
    ? { session: moved }
    : entryOut(moved, next.outMessage, budget, Option.some(budget.month.month))
}

const navigated = (session: Ready, destination: Destination): Ready => ({
  ...withUi(session, (ui) => ({ ...ui, account: AccountUi.initial })),
  at: destination
})

const start = (session: Ready, message: Start.Message): Step => {
  const next = Start.update(session.ui.start, message)
  const base = withUi(session, (ui) => ({ ...ui, start: next.model }))

  if (next.outMessage === undefined) return { session: base }

  return {
    session: base,
    commands: [
      Start.OutMessage.match(next.outMessage, {
        CreateBudget: ({ name }) => Commands.CreateBudget({ name }),
        ConnectYnab: ({ token }) => Commands.ConnectYnab({ token }),
        StartYnabCopy: () => Commands.StartYnabCopy()
      })
    ]
  }
}

const startSettled = (session: Ready): Ready =>
  withUi(session, (ui) => ({ ...ui, start: Start.update(ui.start, Start.Message.Settled()).model }))

const shell = (session: Ready, message: ShellUi.Message): Step => {
  const next = ShellUi.update(session.ui.shell, message)
  const base = withUi(session, (ui) => ({ ...ui, shell: next.model }))

  if (next.outMessage === undefined) return { session: base }

  return ShellUi.OutMessage.match<Step>(next.outMessage, {
    Navigate: ({ destination }) => ({ session: navigated(base, destination) }),
    AddAccount: ({ name, balance, type }) => ({
      session: base,
      commands: [Commands.OpenAccount({ name, balance, type, month: shownMonth(base) })]
    }),
    OpenBudget: ({ budgetId }) => ({
      session: navigated(base, { _tag: "Budget" }),
      commands: [Commands.OpenBudget({ budgetId })]
    }),
    NewBudget: () => ({ session: navigated(base, { _tag: "Budget" }), commands: [Commands.NewBudget()] })
  })
}

const onBudget = (session: Ready, step: (budget: BudgetData) => Step): Step =>
  Option.match(session.data.budget, { onNone: () => ({ session }), onSome: step })

const budgetCommands = (out: BudgetUi.OutMessage, budget: BudgetData): Update.Commands<Message, Phone> => {
  const month = Option.some(budget.month.month)

  switch (out._tag) {
    case "StepMonth":
      return [Commands.ReadBudget({ month: Option.some(addMonths(budget.month.month, out.step)) })]
    case "AddGroup":
      return [Commands.AddGroup({ name: out.name, month })]
    case "AddCategory":
      return [Commands.AddCategory({ groupId: out.groupId, name: out.name, month })]
    case "Assign":
      return [Commands.Assign({ categoryId: out.categoryId, month: budget.month.month, amount: out.amount })]
    case "MoveMoney":
      return [Commands.MoveMoney({ month: budget.month.month, move: out.move, fromMonth: null })]
    case "AutoAssign":
      return [Commands.AutoAssign({ month: budget.month.month, kind: out.kind, categoryIds: out.categoryIds })]
    case "Cover":
      return out.moves.map((move) => Commands.MoveMoney({ month: budget.month.month, move, fromMonth: out.fromMonth }))
    case "SaveTarget":
      return [Commands.SetTarget({ categoryId: out.categoryId, target: out.target, month })]
    case "SnoozeTarget":
      return [Commands.SnoozeTarget({ categoryId: out.categoryId, snoozed: out.month, month })]
    case "Rename":
      return [Commands.RenameCategory({ categoryId: out.categoryId, name: out.name, month })]
    case "SetHidden":
      return [Commands.SetCategoryHidden({ categoryId: out.categoryId, hidden: out.hidden, month })]
    case "Undo":
      return [Commands.Undo({ month })]
    case "Redo":
      return [Commands.Redo({ month })]
    default:
      return notYet
  }
}

const budgetScreen = (session: Ready, message: BudgetUi.Message): Step =>
  onBudget(session, (budget) => {
    const next = BudgetUi.update(session.ui.budget, message, budget)
    const base = withUi(session, (ui) => ({ ...ui, budget: next.model }))

    if (next.outMessage === undefined) return { session: base }

    return { session: base, commands: budgetCommands(next.outMessage, budget) }
  })

const entryAccount = (budget: BudgetData, at: Destination) => {
  if (at._tag === "Account") return Option.some(at.accountId)

  return Option.map(Option.fromNullishOr(budget.accounts.find((account) => !account.closed)), (account) => account.id)
}

type Save = Extract<AccountUi.OutMessage, { readonly _tag: "Save" }>

const transferred = (
  save: Save,
  other: AccountId,
  budget: BudgetData,
  at: Destination,
  month: Option.Option<Month>
): Update.Commands<Message, Phone> => {
  if (Option.isSome(save.transactionId)) return notYet

  return Option.match(entryAccount(budget, at), {
    onNone: () => notYet,
    onSome: (accountId) => [
      Commands.TransferEntry({
        accountId,
        other,
        date: Day.make(save.date),
        memo: save.memo,
        amount: milliunits(save.amount),
        categoryId: save.transferCategory,
        month
      })
    ]
  })
}

const placementOf = (assignment: Exclude<Save["assignment"], { readonly _tag: "Transfer" }>): Placement =>
  assignment._tag === "Split" ? { _tag: "Split", lines: assignment.lines.map(splitLineOf) } : assignment

const saved = (save: Save, budget: BudgetData, at: Destination): Update.Commands<Message, Phone> => {
  const assignment = save.assignment
  const month = Option.some(budget.month.month)

  if (assignment._tag === "Transfer") return transferred(save, assignment.accountId, budget, at, month)

  const entry = {
    date: Day.make(save.date),
    payee: save.payee,
    placement: placementOf(assignment),
    memo: save.memo,
    amount: milliunits(save.amount),
    flag: save.flag,
    month
  }

  if (Option.isSome(save.transactionId))
    return [Commands.EditEntry({ transactionId: save.transactionId.value, ...entry })]

  return Option.match(entryAccount(budget, at), {
    onNone: () => notYet,
    onSome: (accountId) =>
      save.repeat === "never"
        ? [Commands.RecordEntry({ accountId, ...entry })]
        : [Commands.ScheduleEntry({ accountId, ...entry, repeat: repeatOf(save.repeat) })]
  })
}

type Command = Update.Commands<Message, Phone>[number]

const forEach = (
  ids: ReadonlyArray<TransactionId>,
  command: (ids: Array.NonEmptyReadonlyArray<TransactionId>) => Command
): Update.Commands<Message, Phone> => Array.match(ids, { onEmpty: () => [], onNonEmpty: (some) => [command(some)] })

const registerCommands = (
  out: AccountUi.OutMessage,
  budget: BudgetData,
  at: Destination
): Update.Commands<Message, Phone> => {
  if (out._tag === "Save") return saved(out, budget, at)
  const month = Option.some(budget.month.month)

  switch (out._tag) {
    case "Reconcile":
      return at._tag === "Account"
        ? [Commands.ReconcileAccount({ accountId: at.accountId, balance: out.balance, adjust: out.adjust, month })]
        : notYet
    case "CloseAccount":
      return [Commands.CloseAccount({ accountId: out.accountId, month })]
    case "ReopenAccount":
      return [Commands.ReopenAccount({ accountId: out.accountId, month })]
    case "EnterScheduled":
      return [Commands.EnterScheduled({ scheduleId: out.scheduleId, month })]
    case "Delete":
      return forEach(out.transactionIds, (transactionIds) => Commands.DeleteEntries({ transactionIds, month }))
    case "SetCleared":
      return forEach(out.transactionIds, (transactionIds) =>
        Commands.SetCleared({ transactionIds, cleared: out.cleared, month })
      )
    case "Flag":
      return forEach(out.transactionIds, (transactionIds) =>
        Commands.FlagEntries({ transactionIds, flag: out.flag, month })
      )
    case "Undo":
      return [Commands.Undo({ month })]
    case "Redo":
      return [Commands.Redo({ month })]
    default:
      return notYet
  }
}

const register = (session: Ready, message: AccountUi.Message): Step =>
  onBudget(session, (budget) => {
    const page = AccountProps.pageFrom(budget, session.at)

    const next = AccountUi.update(session.ui.account, message, {
      rows: AccountProps.rowsOf(page, session.ui.account),
      accounts: budget.accounts,
      today: budget.today,
      cleared: AccountProps.clearedOf(page),
      working: AccountProps.workingOf(page),
      accountId: page.accountId,
      firstMatch: (draft) => AccountProps.firstMatch(page, draft)
    })

    const base = withUi(session, (ui) => ({ ...ui, account: next.model }))

    return next.outMessage === undefined
      ? { session: base }
      : { session: base, commands: registerCommands(next.outMessage, budget, session.at) }
  })

const budgetRead = (session: Ready, budget: Ready["data"]["budget"]): Step => ({
  session: startSettled(withData(session, (data) => ({ ...data, budget })))
})

const pickedTravel = (model: Model, text: string): Return => {
  if (model.session._tag !== "Ready") return { model }
  const today = Option.map(model.session.data.budget, (budget) => budget.today)
  const to = Option.flatMap(today, (day) => Option.fromNullishOr(pickedDay(text, day)))

  return Option.match(to, {
    onNone: () => ({ model }),
    onSome: (day) => ({ model, commands: [Commands.TravelTo({ to: day })] })
  })
}

const andThen = (step: Step, next: (session: Ready) => Step): Step => {
  const after = next(step.session)

  return { session: after.session, commands: [...(step.commands ?? []), ...(after.commands ?? [])] }
}

const whenSaving =
  (saving: (ui: Ready["ui"]) => boolean, settle: (session: Ready) => Step) =>
  (session: Ready): Step =>
    saving(session.ui) ? settle(session) : { session }

type SaveOutcome = {
  readonly account: AccountUi.Message
  readonly budget: BudgetUi.Message
  readonly entry: EntryUi.Message
}

const saveLanded: SaveOutcome = {
  account: AccountUi.Message.SaveLanded(),
  budget: BudgetUi.Message.SaveLanded(),
  entry: EntryUi.Message.SaveLanded()
}

const saveFailed: SaveOutcome = {
  account: AccountUi.Message.SaveFailed(),
  budget: BudgetUi.Message.SaveFailed(),
  entry: EntryUi.Message.SaveFailed()
}

const settledSaves = (session: Ready, outcome: SaveOutcome): Step =>
  [
    whenSaving(
      (ui) => ui.account.saving,
      (open) => register(open, outcome.account)
    ),
    whenSaving(
      (ui) => ui.budget.saving !== null,
      (open) => budgetScreen(open, outcome.budget)
    ),
    whenSaving(entrySaving, (open) => entryStep(open, outcome.entry))
  ].reduce(andThen, { session })

const inRegister = (session: Ready): Ready => {
  if (session.at._tag === "Account") return session

  if (session.at._tag === "Accounts") return session

  return navigated(session, { _tag: "Accounts" })
}

const reported = (session: Ready, report: Ready["ui"]["report"]): Step => ({
  session: withUi(navigated(session, { _tag: "Reports" }), (ui) => ({ ...ui, report }))
})

const keyCommand = (session: Ready, command: string): Step => {
  switch (command) {
    case "undo":
      return { session, commands: [Commands.Undo({ month: shownMonth(session) })] }
    case "redo":
      return { session, commands: [Commands.Redo({ month: shownMonth(session) })] }
    case "new-transaction":
      return register(inRegister(session), AccountUi.Message.StartedAdding())
    case "go.budget":
      return { session: navigated(session, { _tag: "Budget" }) }
    case "go.accounts":
      return { session: navigated(session, { _tag: "Accounts" }) }
    case "go.reports":
      return { session: navigated(session, { _tag: "Reports" }) }
    case "go.net-worth":
      return reported(session, "netWorth")
    case "go.spending":
      return reported(session, "spending")
    case "go.income-expense":
      return reported(session, "incomeExpense")
    case "go.settings":
      return { session: navigated(session, { _tag: "Settings" }) }
    case "pane.left":
      return { session, commands: [Commands.MovePane({ direction: "left" })] }
    case "pane.right":
      return { session, commands: [Commands.MovePane({ direction: "right" })] }
    case "pane.down":
      return { session, commands: [Commands.MovePane({ direction: "down" })] }
    case "pane.up":
      return { session, commands: [Commands.MovePane({ direction: "up" })] }
    case "item.next":
      return { session, commands: [Commands.MoveItem({ step: 1 })] }
    case "item.previous":
      return { session, commands: [Commands.MoveItem({ step: -1 })] }
    case "item.first":
      return { session, commands: [Commands.MoveItem({ step: -1_000_000 })] }
    case "item.last":
      return { session, commands: [Commands.MoveItem({ step: 1_000_000 })] }
    case "item.open":
      return { session, commands: [Commands.OpenItem()] }
    default:
      return { session }
  }
}

const withPalette = (
  model: Model,
  change: (palette: NonNullable<Model["palette"]>) => NonNullable<Model["palette"]>
): Model => (model.palette === null ? model : { ...model, palette: change(model.palette) })

const movedPalette = (model: Model, step: number): Model => {
  const last = Math.max(0, shownEntries(model).length - 1)

  return withPalette(model, (palette) => ({ ...palette, at: Math.min(last, Math.max(0, palette.at + step)) }))
}

const ranEntry = (model: Model, id: string): Return => {
  if (id.startsWith("account:"))
    return onReady(model, (session) => ({
      session: navigated(session, { _tag: "Account", accountId: AccountId.make(id.slice("account:".length)) })
    }))

  return onReady(model, (session) => keyCommand(session, id.slice("command:".length)))
}

const chosePalette = (model: Model, index: number): Return => {
  const entry = shownEntries(model)[index]
  const closed = { ...model, palette: null }

  return entry === undefined ? { model: closed } : ranEntry(closed, entry.id)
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
    DemoModeChanged: ({ on }) => ({ model: { ...model, demo: on } }),
    Authenticated: () => ({ model: { ...model, session: { _tag: "Loading" } }, commands: [Commands.LoadAll()] }),
    Failed: ({ error }) => {
      const settled = onReady(model, (session) =>
        andThen(settings(startSettled(session), Settings.Message.YnabSettled()), (next) =>
          settledSaves(next, saveFailed)
        )
      )

      return {
        model: { ...settled.model, notice: Option.some(error) },
        commands: model.session._tag === "Ready" ? [Commands.LoadAll()] : []
      }
    },
    DismissedNotice: () => ({ model: { ...model, notice: Option.none() } }),
    Navigated: ({ destination }) => onReady(model, (session) => ({ session: navigated(session, destination) })),
    BudgetRead: ({ budget }) => onReady(model, (session) => budgetRead(session, budget)),
    Changed: ({ budget, history }) => {
      const read = onReady(model, (session) =>
        andThen(budgetRead(session, budget), (next) => settledSaves(next, saveLanded))
      )

      return { ...read, model: { ...read.model, history } }
    },
    Focused: () => ({ model }),
    TypedPalette: ({ text }) => ({ model: withPalette(model, () => ({ query: text, at: 0 })) }),
    MovedPalette: ({ step }) => ({ model: movedPalette(model, step) }),
    ChosePalette: ({ index }) => chosePalette(model, index),
    ClosedPalette: () => ({ model: { ...model, palette: null } }),
    ClosedHelp: () => ({ model: { ...model, help: false } }),
    Keyed: ({ pending, command }) => {
      const next = { ...model, keyPending: pending }

      if (command === null) return { model: next }

      if (command === "palette") return { model: { ...next, palette: { query: "", at: 0 } } }

      if (command === "help") return { model: { ...next, help: !next.help } }

      return onReady(next, (session) => keyCommand(session, command))
    },
    StoreChanged: () =>
      onReady(model, (session) => ({
        session,
        commands: [Commands.ReadBudget({ month: shownMonth(session) })]
      })),
    GotStart: ({ message: child }) => onReady(model, (session) => start(session, child)),
    GotShell: ({ message: child }) => onReady(model, (session) => shell(session, child)),
    ChoseReport: ({ report }) =>
      onReady(model, (session) => ({ session: withUi(session, (ui) => ({ ...ui, report })) })),
    GotIncomeExpense: ({ message: child }) =>
      onReady(model, (session) => ({
        session: withUi(session, (ui) => ({
          ...ui,
          incomeExpense: IncomeExpenseUi.update(ui.incomeExpense, child).model
        }))
      })),
    GotNetWorth: ({ message: child }) =>
      onReady(model, (session) => ({
        session: withUi(session, (ui) => ({ ...ui, netWorth: NetWorthUi.update(ui.netWorth, child).model }))
      })),
    GotSpending: ({ message: child }) =>
      onReady(model, (session) => ({
        session: withUi(session, (ui) => ({ ...ui, spending: SpendingUi.update(ui.spending, child).model }))
      })),
    GotBalances: ({ message: child }) =>
      onReady(model, (session) => ({
        session: withUi(session, (ui) => ({ ...ui, balances: BalancesUi.update(ui.balances, child).model }))
      })),
    GotBudget: ({ message: child }) => onReady(model, (session) => budgetScreen(session, child)),
    GotAccount: ({ message: child }) => onReady(model, (session) => register(session, child)),
    GotAuth: ({ message: child }) => auth(model, child),
    GotSettings: ({ message: child }) => onReady(model, (session) => settings(session, child)),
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
    IconsAsked: () => ({ model }),
    OpenedEntry: () =>
      onReady(model, (session) => ({
        session: withUi(session, (ui) => ({ ...ui, entry: Option.some(EntryUi.picking) }))
      })),
    GotEntry: ({ message: child }) => onReady(model, (session) => entryStep(session, child)),
    YnabLoaded: ({ ynab }) =>
      onReady(model, (session) =>
        settings(startSettled(withData(session, (data) => ({ ...data, ynab }))), Settings.Message.YnabSettled())
      )
  })

export const init = (model: Model): Return => ({ model, commands: [Commands.LoadAll(), Commands.ReadTravel()] })
