import { Option, Schema } from "effect"
import { ProfileView } from "@sth-life/framework/account/contract.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import { Month } from "../../kernel/Month.ts"
import { YnabCopy } from "../../features/ynab/contract.ts"
import { BudgetList } from "../../features/budgets/contract.ts"
import { BudgetView } from "../../features/transactions/View.ts"
import * as AccountUi from "../pages/account/update.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import * as EntryUi from "../pages/entry/update.ts"
import * as BalancesUi from "../pages/balances/update.ts"
import * as SpendingUi from "../pages/spending/update.ts"
import * as NetWorthUi from "../pages/networth/update.ts"
import * as IncomeExpenseUi from "../pages/reports/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as ShellUi from "../pages/shell/update.ts"
import * as Start from "../pages/start/update.ts"

export const wideAt = 960

export const Destination = ShellUi.Destination

export type Destination = ShellUi.Destination

export const BudgetData = BudgetView

export type BudgetData = BudgetView

export const Data = Schema.Struct({
  profile: ProfileView,
  ynab: YnabCopy,
  budgets: BudgetList,
  budget: Schema.Option(BudgetData)
})

export type Data = typeof Data.Type

export const Ui = Schema.Struct({
  settings: Settings.Model,
  start: Start.Model,
  shell: ShellUi.Model,
  budget: BudgetUi.Model,
  account: AccountUi.Model,
  balances: BalancesUi.Model,
  spending: SpendingUi.Model,
  netWorth: NetWorthUi.Model,
  incomeExpense: IncomeExpenseUi.Model,
  report: Schema.Literals(["balances", "netWorth", "spending", "incomeExpense"]),
  entry: Schema.Option(EntryUi.Model)
})

export type Ui = typeof Ui.Type

export const initialUi: Ui = {
  settings: Settings.initial,
  start: Start.initial,
  shell: ShellUi.initial,
  budget: BudgetUi.initial,
  account: AccountUi.initial,
  balances: BalancesUi.initial,
  spending: SpendingUi.initial,
  netWorth: NetWorthUi.initial,
  incomeExpense: IncomeExpenseUi.initial,
  report: "balances",
  entry: Option.none()
}

export const entrySaving = (ui: Ui): boolean =>
  Option.exists(ui.entry, (entry) => entry._tag === "Entering" && entry.saving)

export const savingIn = (ui: Ui): boolean => ui.account.saving || ui.budget.saving !== null || entrySaving(ui)

export const History = Schema.Struct({ canUndo: Schema.Boolean, canRedo: Schema.Boolean })

export type History = typeof History.Type

export const Session = Schema.Union([
  Schema.TaggedStruct("Loading", {}),
  Schema.TaggedStruct("SignedOut", { auth: Auth.Model }),
  Schema.TaggedStruct("Ready", { data: Data, at: Destination, ui: Ui })
])

export type Session = typeof Session.Type

export type Ready = Extract<Session, { readonly _tag: "Ready" }>

export const Model = Schema.Struct({
  width: Schema.Finite,
  origin: Schema.String,
  pocketId: Schema.Boolean,
  session: Session,
  notice: Schema.Option(Schema.String),
  offline: Schema.Boolean,
  demo: Schema.Boolean,
  travelling: Schema.Boolean,
  travelOpen: Schema.Boolean,
  history: History,
  keyPending: Schema.Array(Schema.String),
  mac: Schema.Boolean,
  palette: Schema.NullOr(Schema.Struct({ query: Schema.String, at: Schema.Int })),
  help: Schema.Boolean
})

export type Model = typeof Model.Type

export const isWide = (model: Model): boolean => model.width >= wideAt

export const initial = (width: number, origin: string, pocketId: boolean, demo = false, mac = false): Model => ({
  demo,
  width,
  origin,
  pocketId,
  session: { _tag: "Loading" },
  notice: Option.none(),
  offline: false,
  travelling: false,
  travelOpen: false,
  history: { canUndo: false, canRedo: false },
  keyPending: [],
  mac,
  palette: null,
  help: false
})

export const ready = (data: Data): Ready => ({ _tag: "Ready", data, at: { _tag: "Budget" }, ui: initialUi })

export const shownMonth = (session: Ready): Option.Option<Month> =>
  Option.map(session.data.budget, (budget) => budget.month.month)
