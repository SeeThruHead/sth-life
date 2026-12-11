import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { defineMessageUnion } from "foldkit/message"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { YnabCopy } from "../../features/ynab/contract.ts"
import * as AccountUi from "../pages/account/update.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import * as EntryUi from "../pages/entry/update.ts"
import * as ShellUi from "../pages/shell/update.ts"
import * as BalancesUi from "../pages/balances/update.ts"
import * as SpendingUi from "../pages/spending/update.ts"
import * as NetWorthUi from "../pages/networth/update.ts"
import * as IncomeExpenseUi from "../pages/reports/update.ts"
import * as Start from "../pages/start/update.ts"
import { BudgetData, Data, Destination, History } from "./model.ts"

export const Message = defineMessageUnion({
  Resized: { width: Schema.Finite },
  Loaded: { data: Data },
  SignedOut: {},
  Authenticated: {},
  Failed: { error: Schema.String },
  IconsAsked: {},
  Hidden: {},
  Resumed: {},
  VersionChecked: {},
  TravelRead: { travelling: Schema.Boolean },
  ToggledTravel: {},
  ChoseTravel: { to: Day },
  PickedTravelDate: { text: Schema.String },
  DemoModeChanged: { on: Schema.Boolean },
  TelemetryFlushed: {},
  DismissedNotice: {},
  Navigated: { destination: Destination },
  GotAuth: { message: Auth.Message },
  GotSettings: { message: Settings.Message },
  ConnectionChanged: { online: Schema.Boolean },
  DismissedOffline: {},
  PreferencesSaved: { preferences: Preferences },
  TokenCreated: { secret: Schema.String, token: ApiTokenSummary },
  TokenRevoked: { tokenId: Schema.String },
  YnabLoaded: { ynab: YnabCopy },
  BudgetRead: { budget: Schema.Option(BudgetData) },
  Changed: { budget: Schema.Option(BudgetData), history: History },
  Keyed: { pending: Schema.Array(Schema.String), command: Schema.NullOr(Schema.String) },
  Focused: {},
  TypedPalette: { text: Schema.String },
  MovedPalette: { step: Schema.Int },
  ChosePalette: { index: Schema.Int },
  ClosedPalette: {},
  ClosedHelp: {},
  StoreChanged: {},
  GotStart: { message: Start.Message },
  GotShell: { message: ShellUi.Message },
  GotBalances: { message: BalancesUi.Message },
  GotSpending: { message: SpendingUi.Message },
  GotNetWorth: { message: NetWorthUi.Message },
  GotIncomeExpense: { message: IncomeExpenseUi.Message },
  ChoseReport: { report: Schema.Literals(["balances", "netWorth", "spending", "incomeExpense"]) },
  GotBudget: { message: BudgetUi.Message },
  GotAccount: { message: AccountUi.Message },
  OpenedEntry: {},
  GotEntry: { message: EntryUi.Message }
})

export type Message = typeof Message.Type
