import { maskAmounts } from "@sth-life/framework/client/Demo.ts"
import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as ShellView from "../pages/shell/ShellPage.ts"
import * as ShellUi from "../pages/shell/update.ts"
import * as AccountPage from "../pages/account/AccountPage.ts"
import * as AccountUi from "../pages/account/update.ts"
import {
  categorized,
  duplicated,
  flagged,
  memoed,
  moved as movedTo,
  removed,
  reconciledIn,
  saved,
  withCleared
} from "../../domains/transactions/Register.ts"
import type { YnabCopy } from "../../features/ynab/contract.ts"
import { BudgetList } from "../../features/budgets/contract.ts"
import * as SampleAccounts from "../sample/accounts.ts"
import { Account } from "../../domains/configuration/Account.ts"
import { Memo, Payee, Transaction, adjustmentFor, adjustmentPayee } from "../../domains/transactions/Transaction.ts"
import { AccountId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import * as AccountProps from "../pages/account/props.ts"
import { BudgetLayout } from "../components/layout/BudgetLayout.ts"
import { PhoneShell } from "../components/layout/PhoneShell.ts"
import { incomeExpense } from "../../domains/transactions/IncomeExpense.ts"
import * as IncomeExpensePage from "../pages/reports/IncomeExpensePage.ts"
import * as ReportsUi from "../pages/reports/update.ts"
import * as SampleReports from "../sample/reports.ts"
import { netWorth } from "../../domains/transactions/NetWorth.ts"
import * as NetWorthPage from "../pages/networth/NetWorthPage.ts"
import * as NetWorthUi from "../pages/networth/update.ts"
import { spendingReport } from "../../domains/transactions/Spending.ts"
import * as SpendingPage from "../pages/spending/SpendingPage.ts"
import * as SpendingUi from "../pages/spending/update.ts"
import { balanceSeries } from "../../domains/transactions/Balances.ts"
import * as BalancesPage from "../pages/balances/BalancesPage.ts"
import * as BalancesUi from "../pages/balances/update.ts"
import { EmptyState } from "@sth-life/framework/client/components/layout/EmptyState.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import type { HtmlBuilder } from "foldkit/html"
import * as AppView from "../app/AppView.ts"
import * as AppMessages from "../app/messages.ts"
import * as AppModel from "../app/model.ts"
import * as AppUpdate from "../app/update.ts"
import * as AuthPage from "@sth-life/framework/client/signin/SignInPage.ts"
import * as AuthUpdate from "@sth-life/framework/client/signin/update.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import * as SettingsUpdate from "../pages/settings/update.ts"
import * as Sample from "../sample/sample.ts"
import * as SampleBudget from "../sample/budget.ts"
import * as BudgetPage from "../pages/budget/BudgetPage.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import {
  CategoryGroup,
  added,
  movedCategory,
  movedGroup,
  withCategoryHidden,
  noted,
  renamed,
  targeted,
  snoozedFor,
  withGroup
} from "../../domains/configuration/Category.ts"
import { BudgetMonth, assign, autoAssigned, movedMoney } from "../../domains/transactions/BudgetMonth.ts"
import { addMonths } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"
import { Held } from "../../domains/transactions/Assigning.ts"
import * as BudgetProps from "../pages/budget/props.ts"
import { Upcoming, repeatOf } from "../../domains/transactions/Schedule.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { mount } from "@sth-life/framework/client/stories/mount.ts"

const id = (appearance: Appearance, name: string) =>
  `${name}-${appearance.look}-${appearance.palette}-${appearance.mode}`

export const settings = (
  appearance: Appearance,
  frame: "phone" | "wide",
  ui = SettingsUpdate.initial,
  data = Sample.data(appearance),
  travelling = false
) =>
  mount<SettingsUpdate.Model, SettingsUpdate.Message>(
    {
      Model: SettingsUpdate.Model,
      model: ui,
      update: (model, message) => ({
        model: SettingsUpdate.update(model, message, data.profile.profile.preferences).model
      }),
      view: (state, h) =>
        (frame === "phone" ? SettingsPage.page : SettingsPage.deskPage)(
          SettingsProps.propsFrom(data, state, "https://budget.example", false, travelling),
          h
        )
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    id(appearance, `settings-${frame}`)
  )

export const auth = (appearance: Appearance, mode: AuthUpdate.Mode, error: string | null, pocketId = false) =>
  mount<AuthUpdate.Model, AuthUpdate.Message>(
    {
      Model: AuthUpdate.Model,
      model: { ...AuthUpdate.initial, mode, failure: Option.fromNullishOr(error) },
      update: (model, message) => ({ model: AuthUpdate.update(model, message).model }),
      view: (ui, h: HtmlBuilder<AuthUpdate.Message>) =>
        AuthPage.page({ ui, look: appearance.look, pocketId, title: "Budget" }, h)
    },
    appearance,
    "phone",
    id(appearance, `auth-${mode}-${pocketId}`)
  )

export const app = (
  appearance: Appearance,
  width: number,
  demo = false,
  budget: Option.Option<AppModel.BudgetData> = Option.some(Sample.budget),
  travelling = false,
  extra: Partial<AppModel.Model> = {},
  ynab: YnabCopy = Sample.copying
) => {
  const loaded = AppUpdate.update(
    { ...AppModel.initial(width, "https://budget.example", false, demo, true), travelling, ...extra },
    AppMessages.Message.Loaded({ data: Sample.data(appearance, ynab, budget) })
  ).model

  return mount<AppModel.Model, AppMessages.Message>(
    {
      Model: AppModel.Model,
      model: loaded,
      update: (model, message) => ({ model: AppUpdate.update(model, message).model }),
      view: (model, h) => AppView.shown(model, AppView.body(model, h))
    },
    appearance,
    width >= AppModel.wideAt ? "wide" : "phone",
    id(
      appearance,
      `app-${width}${demo ? "-demo" : ""}${travelling ? "-travelling" : ""}${Object.keys(extra).join("-")}-${ynab.connected ?? "none"}-${ynab.copy === null ? "" : "copy"}`
    )
  )
}

const Snapshot = Schema.Struct({ groups: Schema.Array(CategoryGroup), month: BudgetMonth, ahead: Schema.Array(Held) })

type Snapshot = typeof Snapshot.Type

const BudgetStory = Schema.Struct({
  ui: BudgetUi.Model,
  groups: Schema.Array(CategoryGroup),
  month: BudgetMonth,
  ahead: Schema.Array(Held),
  past: Schema.Array(Snapshot),
  future: Schema.Array(Snapshot)
})

type BudgetStory = typeof BudgetStory.Type

const sequence = (story: BudgetStory) =>
  String(900000000000 + story.groups.length * 100 + story.groups.flatMap((group) => group.categories).length)

const snapshot = (story: BudgetStory): Snapshot => ({ groups: story.groups, month: story.month, ahead: story.ahead })

const takenAhead = (ahead: ReadonlyArray<Held>, fromMonth: Month, move: BudgetUi.Move): ReadonlyArray<Held> =>
  ahead.flatMap((held) => {
    const taken = held.month === fromMonth && move.from._tag === "Category" && held.categoryId === move.from.categoryId
    const has = taken ? held.has - move.amount : held.has

    return has > 0 ? [{ ...held, has: milliunits(has) }] : []
  })

const coveredFromLater = (story: BudgetStory, fromMonth: Month, moves: ReadonlyArray<BudgetUi.Move>): Snapshot => ({
  ...snapshot(story),
  month: moves.reduce(
    (month, move) => ({
      ...movedMoney(month, { _tag: "ReadyToAssign" }, move.to, move.amount),
      assignedLater: milliunits((month.assignedLater ?? 0) - move.amount)
    }),
    story.month
  ),
  ahead: moves.reduce((ahead, move) => takenAhead(ahead, fromMonth, move), story.ahead)
})

const changed = (story: BudgetStory, next: Snapshot): BudgetStory => ({
  ...story,
  ...next,
  past: [...story.past, snapshot(story)],
  future: []
})

const undone = (story: BudgetStory): BudgetStory => {
  const last = story.past.at(-1)

  if (last === undefined) return story

  return { ...story, ...last, past: story.past.slice(0, -1), future: [snapshot(story), ...story.future] }
}

const redone = (story: BudgetStory): BudgetStory => {
  const next = story.future[0]

  if (next === undefined) return story

  return { ...story, ...next, past: [...story.past, snapshot(story)], future: story.future.slice(1) }
}

const applied = (story: BudgetStory, out: BudgetUi.OutMessage): BudgetStory =>
  BudgetUi.OutMessage.match(out, {
    Assign: ({ categoryId, amount }) =>
      changed(story, { ...snapshot(story), month: assign(story.month, categoryId, amount) }),
    MoveMoney: ({ move }) =>
      changed(story, { ...snapshot(story), month: movedMoney(story.month, move.from, move.to, move.amount) }),
    Cover: ({ moves, fromMonth }) =>
      changed(
        story,
        fromMonth === null
          ? {
              ...snapshot(story),
              month: moves.reduce((month, move) => movedMoney(month, move.from, move.to, move.amount), story.month)
            }
          : coveredFromLater(story, fromMonth, moves)
      ),
    Rename: ({ categoryId, name }) =>
      changed(story, { ...snapshot(story), groups: renamed(story.groups, categoryId, name) }),
    SetHidden: ({ categoryId, hidden }) =>
      changed(story, { ...snapshot(story), groups: withCategoryHidden(story.groups, categoryId, hidden) }),
    AddCategory: ({ groupId, name }) =>
      changed(story, {
        ...snapshot(story),
        groups: added(story.groups, groupId, {
          id: CategoryId.make(`01900000-0000-7000-8000-${sequence(story)}`),
          name,
          hidden: false,
          note: "",
          target: null
        })
      }),
    AddGroup: ({ name }) =>
      changed(story, {
        ...snapshot(story),
        groups: withGroup(story.groups, {
          id: CategoryGroupId.make(`01900000-0000-7000-8000-${sequence(story)}`),
          name,
          hidden: false,
          categories: []
        })
      }),
    StepMonth: ({ step }) => ({ ...story, month: { ...story.month, month: addMonths(story.month.month, step) } }),
    AutoAssign: ({ kind, categoryIds }) =>
      changed(story, {
        ...snapshot(story),
        month: autoAssigned(
          story.month,
          kind,
          BudgetProps.goalsOf(story.groups, story.month).filter((goal) => categoryIds.includes(goal.categoryId))
        )
      }),
    SaveTarget: ({ categoryId, target }) =>
      changed(story, { ...snapshot(story), groups: targeted(story.groups, categoryId, target) }),
    SnoozeTarget: ({ categoryId, month }) =>
      changed(story, { ...snapshot(story), groups: snoozedFor(story.groups, categoryId, month) }),
    SaveNote: ({ categoryId, note }) =>
      changed(story, { ...snapshot(story), groups: noted(story.groups, categoryId, note) }),
    Undo: () => undone(story),
    Redo: () => redone(story),
    MoveGroup: ({ groupId, before }) =>
      changed(story, { ...snapshot(story), groups: movedGroup(story.groups, groupId, before) }),
    MoveCategory: ({ categoryId, groupId, before }) =>
      changed(story, { ...snapshot(story), groups: movedCategory(story.groups, categoryId, groupId, before) })
  })

const budgetStep = (story: BudgetStory, message: BudgetUi.Message): BudgetStory => {
  const next = BudgetUi.update(story.ui, message, story)
  const moved = { ...story, ui: next.model }

  return next.outMessage === undefined
    ? moved
    : budgetStep(applied(moved, next.outMessage), BudgetUi.Message.SaveLanded())
}

const budgetProgram = (
  appearance: Appearance,
  name: string,
  frame: "panel" | "wide" | "phone",
  view: (story: BudgetStory, h: HtmlBuilder<BudgetUi.Message>) => ReturnType<typeof BudgetPage.table>,
  groups: ReadonlyArray<CategoryGroup>,
  month: BudgetMonth,
  ui: BudgetUi.Model,
  ahead: ReadonlyArray<Held> = SampleBudget.ahead
) =>
  mount<BudgetStory, BudgetUi.Message>(
    {
      Model: BudgetStory,
      model: { ui, groups, month, ahead, past: [], future: [] },
      update: (story, message) => ({ model: budgetStep(story, message) }),
      view
    },
    appearance,
    frame,
    id(appearance, `budget-${name}`)
  )

const screenProps = (appearance: Appearance, story: BudgetStory, history = true) => ({
  look: appearance.look,
  data: story,
  ui: story.ui,
  history: history ? Option.some({ canUndo: story.past.length > 0, canRedo: story.future.length > 0 }) : Option.none()
})

export const budgetTable = (
  appearance: Appearance,
  name: string,
  groups = SampleBudget.groups,
  month = SampleBudget.february,
  ui = BudgetUi.initial
) =>
  budgetProgram(
    appearance,
    `table-${name}`,
    "panel",
    (story, h) => BudgetPage.table(screenProps(appearance, story), h),
    groups,
    month,
    ui
  )

export const budgetHeader = (
  appearance: Appearance,
  name: string,
  month = SampleBudget.february,
  ui = BudgetUi.initial
) =>
  budgetProgram(
    appearance,
    `header-${name}`,
    "panel",
    (story, h) => BudgetPage.header(screenProps(appearance, story), h),
    SampleBudget.groups,
    month,
    ui
  )

export const budgetUi = BudgetUi.initial

export const budgetScreen = (
  appearance: Appearance,
  name: string,
  groups = SampleBudget.groups,
  month = SampleBudget.february,
  ui = BudgetUi.initial,
  history = true,
  loading = false,
  ahead = SampleBudget.ahead
) =>
  budgetProgram(
    appearance,
    `screen-${name}`,
    "wide",
    (story, h) => BudgetPage.screen({ ...screenProps(appearance, story, history), loading }, h),
    groups,
    month,
    ui,
    ahead
  )

export const hiddenOpen = (appearance: Appearance) =>
  budgetScreen(appearance, "hidden-open", SampleBudget.withHidden, SampleBudget.february, {
    ...BudgetUi.initial,
    showingHidden: true
  })

export const phoneBudget = (
  appearance: Appearance,
  name: string,
  groups = SampleBudget.groups,
  month = SampleBudget.february
) =>
  budgetProgram(
    appearance,
    `phone-${name}`,
    "phone",
    (story, h) => BudgetPage.screen({ ...screenProps(appearance, story), phone: true }, h),
    groups,
    month,
    BudgetUi.initial
  )

const AppStory = Schema.Struct({
  shell: ShellUi.Model,
  at: ShellUi.Destination,
  accounts: Schema.Array(Account),
  transactions: Schema.Array(Transaction),
  scheduled: Schema.Array(Upcoming),
  account: AccountUi.Model,
  earlier: Schema.Array(Schema.Array(Transaction)),
  later: Schema.Array(Schema.Array(Transaction)),
  budget: BudgetStory,
  budgets: BudgetList
})

type AppStory = typeof AppStory.Type

const AppMessage = defineMessageUnion({
  GotShell: { message: ShellUi.Message },
  GotBudget: { message: BudgetUi.Message },
  GotAccount: { message: AccountUi.Message }
})

type AppMessage = typeof AppMessage.Type

const opening = (story: AppStory, name: Account["name"], balance: Milliunits): AppStory => {
  const index = story.accounts.length + 1
  const accountId = AccountId.make(`01900000-0000-7000-8000-${String(800000000000 + index)}`)

  return {
    ...story,
    accounts: [...story.accounts, { id: accountId, name, kind: "checking", onBudget: true, closed: false, note: "" }],
    transactions: [
      ...story.transactions,
      {
        id: TransactionId.make(`01900000-0000-7000-8000-${String(810000000000 + index)}`),
        accountId,
        date: Day.make("2026-02-15"),
        payee: Payee.make("Starting Balance"),
        assignment: { _tag: "ReadyToAssign" },
        memo: Memo.make(""),
        amount: balance,
        cleared: "reconciled",
        flag: "none"
      }
    ]
  }
}

const shellStep = (story: AppStory, message: ShellUi.Message): AppStory => {
  const next = ShellUi.update(story.shell, message)
  const moved = { ...story, shell: next.model }

  if (next.outMessage === undefined) return moved

  return ShellUi.OutMessage.match(next.outMessage, {
    Navigate: ({ destination }) => ({ ...moved, at: destination, account: AccountUi.initial }),
    AddAccount: ({ name, balance }) => opening(moved, name, balance),
    OpenBudget: ({ budgetId }) => ({ ...moved, budgets: { ...moved.budgets, open: budgetId } }),
    NewBudget: () => moved
  })
}

const elsewhere = (h: HtmlBuilder<AppMessage>) => EmptyState(h, { title: "Settings", text: "This page comes next." })

const today = Day.make("2026-02-15")

const pageOf = (story: AppStory) => ({
  accountId: story.at._tag === "Account" ? Option.some(story.at.accountId) : Option.none<AccountId>(),
  accounts: story.accounts,
  groups: story.budget.groups,
  transactions: story.transactions,
  scheduled: story.scheduled,
  month: story.budget.month,
  today
})

const accountProps = (story: AppStory) => ({
  page: pageOf(story),
  ui: story.account,
  history: { canUndo: story.earlier.length > 0, canRedo: story.later.length > 0 }
})

const newTransactionId = (story: AppStory, offset = 0) =>
  TransactionId.make(`01900000-0000-7000-8000-${String(820000000000 + story.transactions.length + offset)}`)

const closedStory = (story: AppStory, accountId: AccountId, closed: boolean): AppStory => ({
  ...story,
  accounts: story.accounts.map((account) => (account.id === accountId ? { ...account, closed } : account))
})

const recorded = (story: AppStory, transactions: ReadonlyArray<Transaction>): AppStory => ({
  ...story,
  transactions,
  earlier: [...story.earlier, story.transactions],
  later: []
})

const savedTransaction = (
  story: AppStory,
  save: Extract<AccountUi.OutMessage, { readonly _tag: "Save" }>
): AppStory => {
  const existing = Option.flatMap(save.transactionId, (transactionId) =>
    Option.fromNullishOr(story.transactions.find((entry) => entry.id === transactionId))
  )

  const fallback =
    story.at._tag === "Account" ? story.at.accountId : (story.accounts[0]?.id ?? SampleAccounts.accountId(1))

  const base = Option.getOrElse(existing, () => ({
    id: newTransactionId(story),
    accountId: fallback,
    cleared: "uncleared" as const,
    flag: "none" as const
  }))

  return recorded(
    story,
    saved(story.transactions, {
      ...base,
      date: Day.make(save.date),
      payee: Payee.make(save.payee),
      assignment: save.assignment,
      memo: Memo.make(save.memo),
      amount: milliunits(save.amount)
    })
  )
}

const scheduledFrom = (story: AppStory, save: Extract<AccountUi.OutMessage, { readonly _tag: "Save" }>): AppStory => ({
  ...story,
  scheduled: [
    ...story.scheduled,
    {
      id: ScheduledTransactionId.make(`01900000-0000-7000-8000-${String(830000000000 + story.scheduled.length)}`),
      accountId: story.at._tag === "Account" ? story.at.accountId : SampleAccounts.accountId(1),
      next: Day.make(save.date),
      payee: Payee.make(save.payee),
      assignment: save.assignment,
      memo: Memo.make(save.memo),
      amount: milliunits(save.amount),
      flag: save.flag,
      repeat: repeatOf(save.repeat)
    }
  ]
})

const enteredFrom = (story: AppStory, scheduleId: ScheduledTransactionId): AppStory => {
  const upcoming = story.scheduled.find((entry) => entry.id === scheduleId)

  if (upcoming === undefined) return story

  const entered: Transaction = {
    id: newTransactionId(story),
    accountId: upcoming.accountId,
    date: today,
    payee: upcoming.payee,
    assignment: upcoming.assignment,
    memo: upcoming.memo,
    amount: upcoming.amount,
    cleared: "uncleared",
    flag: upcoming.flag
  }

  return {
    ...recorded(story, [...story.transactions, entered]),
    scheduled: story.scheduled.filter((entry) => entry.id !== scheduleId)
  }
}

const reconciledStory = (story: AppStory, balance: Milliunits, adjust: boolean): AppStory => {
  if (story.at._tag !== "Account") return story
  const accountId = story.at.accountId
  const adjustment = adjustmentFor(AccountProps.clearedOf(pageOf(story)), balance)
  const reconciled = reconciledIn(story.transactions, accountId)

  const extra: ReadonlyArray<Transaction> =
    adjust && adjustment !== 0
      ? [
          {
            id: newTransactionId(story),
            accountId,
            date: today,
            payee: Payee.make(adjustmentPayee),
            assignment: { _tag: "ReadyToAssign" },
            memo: Memo.make(""),
            amount: adjustment,
            cleared: "reconciled",
            flag: "none"
          }
        ]
      : []

  return recorded(story, [...reconciled, ...extra])
}

const accountApplied = (story: AppStory, out: AccountUi.OutMessage): AppStory =>
  AccountUi.OutMessage.match(out, {
    Save: (save) =>
      save.repeat === "never" || Option.isSome(save.transactionId)
        ? savedTransaction(story, save)
        : scheduledFrom(story, save),
    EnterScheduled: ({ scheduleId }) => enteredFrom(story, scheduleId),
    SetCleared: ({ transactionIds, cleared }) =>
      recorded(story, withCleared(story.transactions, transactionIds, cleared)),
    Duplicate: ({ transactionIds }) =>
      recorded(
        story,
        duplicated(story.transactions, transactionIds, (index) => newTransactionId(story, index))
      ),
    Flag: ({ transactionIds, flag }) => recorded(story, flagged(story.transactions, transactionIds, flag)),
    Categorize: ({ transactionIds, assignment }) =>
      recorded(story, categorized(story.transactions, transactionIds, assignment)),
    EditMemo: ({ transactionIds, memo }) => recorded(story, memoed(story.transactions, transactionIds, memo)),
    Move: ({ transactionIds, accountId }) => recorded(story, movedTo(story.transactions, transactionIds, accountId)),
    Delete: ({ transactionIds }) => recorded(story, removed(story.transactions, transactionIds)),
    Reconcile: ({ balance, adjust }) => reconciledStory(story, balance, adjust),
    CloseAccount: ({ accountId }) => closedStory(story, accountId, true),
    ReopenAccount: ({ accountId }) => closedStory(story, accountId, false),
    Undo: () => {
      const last = story.earlier.at(-1)

      if (last === undefined) return story

      return {
        ...story,
        transactions: last,
        earlier: story.earlier.slice(0, -1),
        later: [story.transactions, ...story.later]
      }
    },
    Redo: () => {
      const next = story.later[0]

      if (next === undefined) return story

      return {
        ...story,
        transactions: next,
        earlier: [...story.earlier, story.transactions],
        later: story.later.slice(1)
      }
    }
  })

const accountStep = (story: AppStory, message: AccountUi.Message): AppStory => {
  const next = AccountUi.update(story.account, message, {
    rows: AccountProps.rowsOf(pageOf(story), story.account),
    accounts: story.accounts,
    cleared: AccountProps.clearedOf(pageOf(story)),
    working: AccountProps.workingOf(pageOf(story)),
    accountId: pageOf(story).accountId,
    today,
    firstMatch: (draft) => AccountProps.firstMatch(pageOf(story), draft)
  })

  const updated = { ...story, account: next.model }

  return next.outMessage === undefined
    ? updated
    : accountStep(accountApplied(updated, next.outMessage), AccountUi.Message.SaveLanded())
}

const shellView = (story: AppStory, h: HtmlBuilder<AppMessage>, phone: boolean) =>
  h.submodel({
    slotId: phone ? "shell-phone" : "shell",
    view: ShellView.view,
    model: {
      budgetName: "My Budget",
      budgets: story.budgets,
      accounts: story.accounts,
      transactions: story.transactions,
      at: story.at,
      ui: story.shell,
      phone
    },
    toParentMessage: (message) => AppMessage.GotShell({ message })
  })

const mainView = (appearance: Appearance, story: AppStory, h: HtmlBuilder<AppMessage>, phone = false) => {
  switch (story.at._tag) {
    case "Budget":
      return h.submodel({
        slotId: phone ? "budget-phone" : "budget",
        view: BudgetPage.screenView,
        model: { ...screenProps(appearance, story.budget), phone },
        toParentMessage: (message) => AppMessage.GotBudget({ message })
      })
    case "Settings":
      return elsewhere(h)
    case "AccountList":
      return shellView(story, h, phone)
    default:
      return h.submodel({
        slotId: phone ? "account-phone" : "account",
        view: AccountPage.view,
        model: { ...accountProps(story), phone },
        toParentMessage: (message) => AppMessage.GotAccount({ message })
      })
  }
}

const appProgram = (accounts: ReadonlyArray<Account>, at: ShellUi.Destination) => ({
  Model: AppStory,
  model: {
    shell: ShellUi.initial,
    at,
    accounts,
    transactions: SampleAccounts.transactions,
    scheduled: SampleAccounts.scheduled,
    account: AccountUi.initial,
    earlier: [],
    later: [],
    budgets: Sample.budgets,
    budget: {
      ui: BudgetUi.initial,
      groups: SampleBudget.groups,
      month: SampleBudget.february,
      ahead: SampleBudget.ahead,
      past: [],
      future: []
    }
  },
  update: (story: AppStory, message: AppMessage) => ({
    model: AppMessage.match(message, {
      GotShell: ({ message: child }) => shellStep(story, child),
      GotBudget: ({ message: child }) => ({ ...story, budget: budgetStep(story.budget, child) }),
      GotAccount: ({ message: child }) => accountStep(story, child)
    })
  })
})

export const appLayout = (
  appearance: Appearance,
  name: string,
  accounts = SampleAccounts.accounts,
  at: ShellUi.Destination = { _tag: "Budget" },
  demo = false
) =>
  mount<AppStory, AppMessage>(
    {
      ...appProgram(accounts, at),
      view: (story, h) => {
        const page = BudgetLayout(h, { sidebar: shellView(story, h, false), main: mainView(appearance, story, h) })

        return demo ? maskAmounts(page) : page
      }
    },
    appearance,
    "wide",
    id(appearance, `app-layout-${name}${demo ? "-demo" : ""}`)
  )

type PhoneTab = "budget" | "accounts" | "settings"

const phoneTabs: ReadonlyArray<{ readonly value: PhoneTab; readonly label: string }> = [
  { value: "budget", label: "Budget" },
  { value: "accounts", label: "Accounts" },
  { value: "settings", label: "Settings" }
]

const tabOf = (at: ShellUi.Destination): PhoneTab => {
  if (at._tag === "Budget") return "budget"

  return at._tag === "Settings" ? "settings" : "accounts"
}

const destinationOf = (tab: PhoneTab): ShellUi.Destination => {
  if (tab === "budget") return { _tag: "Budget" }

  return tab === "settings" ? { _tag: "Settings" } : { _tag: "AccountList" }
}

export const phoneLayout = (
  appearance: Appearance,
  name: string,
  at: ShellUi.Destination = { _tag: "Budget" },
  frame: "phone" | "wide" = "phone"
) =>
  mount<AppStory, AppMessage>(
    {
      ...appProgram(SampleAccounts.accounts, at),
      view: (story, h) =>
        PhoneShell(h, {
          tabs: phoneTabs,
          active: tabOf(story.at),
          onChoose: (tab: PhoneTab) =>
            AppMessage.GotShell({ message: ShellUi.Message.Chose({ destination: destinationOf(tab) }) }),
          children: [mainView(appearance, story, h, true)]
        })
    },
    appearance,
    frame,
    id(appearance, `phone-layout-${name}`)
  )

export const incomeExpenseReport = (appearance: Appearance, name: string, frame: "wide" | "phone") => {
  const report = incomeExpense(
    SampleReports.months,
    SampleReports.income,
    SampleReports.spending,
    SampleReports.groups,
    SampleReports.sourceName
  )

  return mount<ReportsUi.Model, ReportsUi.Message>(
    {
      Model: ReportsUi.Model,
      model: ReportsUi.initial,
      update: (model, message) => ({ model: ReportsUi.update(model, message).model }),
      view: (ui, h) => IncomeExpensePage.page({ report, ui }, h)
    },
    appearance,
    frame,
    id(appearance, `income-expense-${name}`)
  )
}

const spans = {
  year: { months: SampleReports.months, balances: SampleReports.balances },
  twoYears: { months: SampleReports.twoYears, balances: SampleReports.twoYearBalances }
}

export const netWorthReport = (
  appearance: Appearance,
  name: string,
  frame: "wide" | "phone",
  span: keyof typeof spans = "year"
) => {
  const months = netWorth(spans[span].balances, spans[span].months)

  return mount<NetWorthUi.Model, NetWorthUi.Message>(
    {
      Model: NetWorthUi.Model,
      model: NetWorthUi.initial,
      update: (model, message) => ({ model: NetWorthUi.update(model, message).model }),
      view: (ui, h) => NetWorthPage.page({ months, ui }, h)
    },
    appearance,
    frame,
    id(appearance, `net-worth-${name}`)
  )
}

export const spendingByCategory = (appearance: Appearance, name: string, frame: "wide" | "phone") => {
  const report = spendingReport(
    incomeExpense(
      SampleReports.months,
      SampleReports.income,
      SampleReports.spending,
      SampleReports.groups,
      SampleReports.sourceName
    )
  )

  return mount<SpendingUi.Model, SpendingUi.Message>(
    {
      Model: SpendingUi.Model,
      model: SpendingUi.initial,
      update: (model, message) => ({ model: SpendingUi.update(model, message).model }),
      view: (ui, h) => SpendingPage.page({ report, ui }, h)
    },
    appearance,
    frame,
    id(appearance, `spending-${name}`)
  )
}

export const balanceOverTime = (
  appearance: Appearance,
  name: string,
  frame: "wide" | "phone",
  span: keyof typeof spans = "year"
) => {
  const series = balanceSeries(spans[span].balances, spans[span].months, SampleReports.balanceAccounts)

  return mount<BalancesUi.Model, BalancesUi.Message>(
    {
      Model: BalancesUi.Model,
      model: BalancesUi.initial,
      update: (model, message) => ({ model: BalancesUi.update(model, message).model }),
      view: (ui, h) => BalancesPage.page({ series, months: spans[span].months, ui }, h)
    },
    appearance,
    frame,
    id(appearance, `balances-${name}`)
  )
}
