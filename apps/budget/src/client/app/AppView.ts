import { maskAmounts } from "@sth-life/framework/client/Demo.ts"
import { Option } from "effect"
import * as Keymap from "@sth-life/framework/Keymap.ts"
import { WithKeyHint } from "@sth-life/framework/client/components/layout/KeyHint.ts"
import type { KeyHintProps } from "@sth-life/framework/client/components/layout/KeyHint.ts"
import { commands } from "../lib/keymap.ts"
import { helpGroups, paletteKey } from "../lib/palette.ts"
import type { PaletteKey } from "../lib/palette.ts"
import { CommandPalette } from "@sth-life/framework/client/components/layout/CommandPalette.ts"
import { shownEntries } from "./palette.ts"
import { FocusOverlay } from "./mounts.ts"
import { KeyHelp } from "@sth-life/framework/client/components/layout/KeyHelp.ts"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { BudgetLayout } from "../components/layout/BudgetLayout.ts"
import { Notice } from "@sth-life/framework/client/components/layout/Notice.ts"
import { TravelBanner } from "@sth-life/framework/client/components/layout/TravelBanner.ts"
import { addDays, longDay } from "@sth-life/kernel/Day.ts"
import { travelChoices } from "@sth-life/framework/TimeTravelContract.ts"
import { PhoneShell } from "../components/layout/PhoneShell.ts"
import { Themed } from "@sth-life/framework/client/components/layout/Themed.ts"
import * as SignInPage from "@sth-life/framework/client/signin/SignInPage.ts"
import * as AccountPage from "../pages/account/AccountPage.ts"
import * as AccountProps from "../pages/account/props.ts"
import * as BudgetPage from "../pages/budget/BudgetPage.ts"
import * as BalancesPage from "../pages/balances/BalancesPage.ts"
import { reportSeries } from "../pages/balances/props.ts"
import * as SpendingPage from "../pages/spending/SpendingPage.ts"
import { spendingFrom } from "../pages/spending/props.ts"
import * as NetWorthPage from "../pages/networth/NetWorthPage.ts"
import { netWorthFrom } from "../pages/networth/props.ts"
import * as IncomeExpensePage from "../pages/reports/IncomeExpensePage.ts"
import { incomeExpenseFrom } from "../pages/reports/props.ts"
import { ReportShelf } from "../components/reports/ReportShelf.ts"
import * as ShellPage from "../pages/shell/ShellPage.ts"
import * as StartPage from "../pages/start/StartPage.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as EntryPage from "../pages/entry/EntryPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import { defaultAppearance } from "@sth-life/framework/client/theme/themes.ts"
import { Message } from "./messages.ts"
import { isWide } from "./model.ts"
import { destinationOf, phoneTabs, tabOf } from "./pages.ts"
import type { Tab } from "./pages.ts"
import type { BudgetData, Model, Ready } from "./model.ts"
import { unstarted, copyPlaceOf } from "../lib/budgets.ts"

export const title = "Budget"

const settings = (h: HtmlBuilder<Message>, model: Model, session: Ready, wide: boolean): Html =>
  h.submodel({
    slotId: wide ? "settings-desk" : "settings",
    view: wide ? SettingsPage.deskView : SettingsPage.view,
    model: SettingsProps.propsFrom(
      session.data,
      session.ui.settings,
      model.origin,
      model.demo,
      model.travelling,
      model.mac
    ),
    toParentMessage: (message) => Message.GotSettings({ message })
  })

const shell = (h: HtmlBuilder<Message>, session: Ready, budget: BudgetData, phone: boolean): Html =>
  h.submodel({
    slotId: phone ? "shell-phone" : "shell",
    view: ShellPage.view,
    model: {
      budgetName: budget.name,
      budgets: session.data.budgets,
      accounts: budget.accounts,
      transactions: budget.transactions,
      at: session.at,
      ui: session.ui.shell,
      phone
    },
    toParentMessage: (message) => Message.GotShell({ message })
  })

const budgetScreen = (
  h: HtmlBuilder<Message>,
  model: Model,
  session: Ready,
  budget: BudgetData,
  phone: boolean
): Html =>
  h.submodel({
    slotId: phone ? "budget-phone" : "budget",
    view: BudgetPage.screenView,
    model: {
      look: session.data.profile.profile.preferences.appearance.look,
      data: budget,
      ui: session.ui.budget,
      history: Option.some(model.history),
      phone
    },
    toParentMessage: (message) => Message.GotBudget({ message })
  })

const register = (h: HtmlBuilder<Message>, model: Model, session: Ready, budget: BudgetData, phone: boolean): Html =>
  h.submodel({
    slotId: phone ? "account-phone" : "account",
    view: AccountPage.view,
    model: {
      page: AccountProps.pageFrom(budget, session.at),
      ui: session.ui.account,
      history: model.history,
      phone
    },
    toParentMessage: (message) => Message.GotAccount({ message })
  })

const chosenReport = (h: HtmlBuilder<Message>, session: Ready, budget: BudgetData): Html => {
  switch (session.ui.report) {
    case "spending":
      return h.submodel({
        slotId: "spending",
        view: SpendingPage.view,
        model: { report: spendingFrom(budget), ui: session.ui.spending },
        toParentMessage: (message) => Message.GotSpending({ message })
      })
    case "netWorth":
      return h.submodel({
        slotId: "net-worth",
        view: NetWorthPage.view,
        model: { months: netWorthFrom(budget), ui: session.ui.netWorth },
        toParentMessage: (message) => Message.GotNetWorth({ message })
      })
    case "incomeExpense":
      return h.submodel({
        slotId: "income-expense",
        view: IncomeExpensePage.view,
        model: { report: incomeExpenseFrom(budget), ui: session.ui.incomeExpense },
        toParentMessage: (message) => Message.GotIncomeExpense({ message })
      })
    case "balances":
      return h.submodel({
        slotId: "balances",
        view: BalancesPage.view,
        model: { ...reportSeries(budget), ui: session.ui.balances },
        toParentMessage: (message) => Message.GotBalances({ message })
      })
  }
}

const reports = (h: HtmlBuilder<Message>, session: Ready, budget: BudgetData): Html =>
  ReportShelf(h, {
    look: session.data.profile.profile.preferences.appearance.look,
    chosen: session.ui.report,
    onChoose: (report) => Message.ChoseReport({ report }),
    report: chosenReport(h, session, budget)
  })

const main = (h: HtmlBuilder<Message>, model: Model, session: Ready, budget: BudgetData, phone: boolean): Html => {
  switch (session.at._tag) {
    case "Budget":
      return budgetScreen(h, model, session, budget, phone)
    case "Settings":
      return phone
        ? settings(h, model, session, false)
        : Screen(h, { roomy: true, children: [settings(h, model, session, true)] })
    case "AccountList":
      return shell(h, session, budget, phone)
    case "Reports":
      return phone ? reports(h, session, budget) : Screen(h, { roomy: true, children: [reports(h, session, budget)] })
    default:
      return register(h, model, session, budget, phone)
  }
}

const travelBar = (h: HtmlBuilder<Message>, model: Model, budget: BudgetData) =>
  model.travelling
    ? {
        banner: TravelBanner(h, {
          day: longDay(budget.today),
          open: model.travelOpen,
          choices: travelChoices(budget.today),
          earliest: addDays(budget.today, 1),
          onToggle: Message.ToggledTravel(),
          onChoose: (to) => Message.ChoseTravel({ to }),
          onPick: (text) => Message.PickedTravelDate({ text })
        })
      }
    : {}

const started = (h: HtmlBuilder<Message>, model: Model, session: Ready, budget: BudgetData): Html =>
  isWide(model)
    ? BudgetLayout(h, {
        sidebar: shell(h, session, budget, false),
        main: main(h, model, session, budget, false),
        ...travelBar(h, model, budget)
      })
    : PhoneShell(h, {
        tabs: phoneTabs,
        active: tabOf(session.at),
        onChoose: (tab: Tab) => Message.Navigated({ destination: destinationOf(tab) }),
        add: { label: "New transaction", onPress: Message.OpenedEntry() },
        children: [main(h, model, session, budget, true)],
        ...travelBar(h, model, budget)
      })

const startPage = (h: HtmlBuilder<Message>, session: Ready): Html =>
  h.submodel({
    slotId: "start",
    view: StartPage.view,
    model: {
      ui: session.ui.start,
      ynab: session.data.ynab,
      copyElsewhere: copyPlaceOf(session.data.ynab, session.data.budgets)._tag === "Elsewhere"
    },
    toParentMessage: (message) => Message.GotStart({ message })
  })

const keyHint = (model: Model, session: Ready): KeyHintProps | null => {
  if (model.keyPending.length === 0) return null
  const bindings = Keymap.bound(commands, session.data.profile.profile.preferences.keys)

  return {
    pressed: Keymap.describe(model.keyPending.join(" "), model.mac),
    hints: Keymap.hints(bindings, model.keyPending).map((hint) => ({
      key: Keymap.describe(hint.key, model.mac),
      title: hint.title
    }))
  }
}

const paletteMessage = (key: PaletteKey, at: number): Message => {
  if (key._tag === "Move") return Message.MovedPalette({ step: key.step })

  if (key._tag === "Choose") return Message.ChosePalette({ index: at })

  return Message.ClosedPalette()
}

const palette = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => {
  if (model.palette === null) return []
  const at = model.palette.at

  return [
    CommandPalette(h, {
      query: model.palette.query,
      items: shownEntries(model),
      at,
      onType: (text) => Message.TypedPalette({ text }),
      onKey: (key, modifiers) => Option.map(paletteKey(key, modifiers.ctrlKey), (found) => paletteMessage(found, at)),
      onChoose: (index) => Message.ChosePalette({ index }),
      onClose: Message.ClosedPalette(),
      focus: FocusOverlay()
    })
  ]
}

const entry = (h: HtmlBuilder<Message>, session: Ready): ReadonlyArray<Html> =>
  Option.match(Option.all({ ui: session.ui.entry, budget: session.data.budget }), {
    onNone: () => [],
    onSome: ({ ui, budget }) => [
      h.submodel({
        slotId: "entry",
        view: EntryPage.view,
        model: {
          ui,
          budget,
          accountId: session.at._tag === "Account" ? Option.some(session.at.accountId) : Option.none()
        },
        toParentMessage: (message) => Message.GotEntry({ message })
      })
    ]
  })

const help = (h: HtmlBuilder<Message>, model: Model, session: Ready): ReadonlyArray<Html> =>
  model.help
    ? [
        KeyHelp(h, {
          groups: helpGroups(Keymap.bound(commands, session.data.profile.profile.preferences.keys), model.mac),
          onClose: Message.ClosedHelp(),
          focus: FocusOverlay()
        })
      ]
    : []

const ready = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html =>
  WithKeyHint(h, {
    hint: keyHint(model, session),
    overlays: [...entry(h, session), ...palette(h, model), ...help(h, model, session)],
    child: Option.match(session.data.budget, {
      onNone: () => (unstarted(session.data.budgets) ? startPage(h, session) : Centered(h, { title, children: [] })),
      onSome: (budget) => started(h, model, session, budget)
    })
  })

const offlineNote = "You're offline. Changes are kept on this device and sent when you're back online."

const notice = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => [
  ...(model.offline ? [Notice(h, { text: offlineNote, onDismiss: Message.DismissedOffline() })] : []),
  ...Option.match(model.notice, {
    onNone: () => [],
    onSome: (text) => [Notice(h, { text, onDismiss: Message.DismissedNotice() })]
  })
]

export const body = (model: Model, h: HtmlBuilder<Message>): Html => {
  const session = model.session

  if (session._tag === "Loading") return Centered(h, { title, children: [] })

  if (session._tag === "SignedOut")
    return h.submodel({
      slotId: "auth",
      view: SignInPage.view,
      model: { ui: session.auth, look: defaultAppearance.look, pocketId: model.pocketId, title },
      toParentMessage: (message) => Message.GotAuth({ message })
    })

  return ready(h, model, session)
}

const appearanceOf = (model: Model) =>
  model.session._tag === "Ready" ? model.session.data.profile.profile.preferences.appearance : defaultAppearance

export const shown = (model: Model, html: Html): Html => (model.demo ? maskAmounts(html) : html)

export const view = (model: Model, h: HtmlBuilder<Message>): Html =>
  shown(model, Themed(h, { appearance: appearanceOf(model), children: [body(model, h), ...notice(h, model)] }))
