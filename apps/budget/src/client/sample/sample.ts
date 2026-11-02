import { DateTime, Option } from "effect"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"
import { DisplayName, Username } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { ApiTokenId, BudgetId, UserId } from "../../kernel/Ids.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import type { BudgetData, Data } from "../app/model.ts"
import * as SampleAccounts from "./accounts.ts"
import * as SampleBudget from "./budget.ts"
import * as SamplePayees from "./payees.ts"
import type { YnabCopy } from "../../features/ynab/contract.ts"
import { Month } from "../../kernel/Month.ts"
import type { BudgetList } from "../../features/budgets/contract.ts"

export const copying: YnabCopy = {
  connected: "Household",
  problem: null,
  copy: {
    budgetId: BudgetId.make("01900000-0000-7000-8000-e00000000001"),
    start: Month.make("2026-11"),
    startedAt: "2026-10-30T20:00:00.000Z",
    syncedAt: "2026-11-02T14:15:00.000Z",
    planName: "Household",
    error: null,
    audit: { month: Month.make("2026-11"), differences: [] }
  }
}

export const justStarted: YnabCopy = {
  connected: "Household",
  problem: null,
  copy: {
    budgetId: BudgetId.make("01900000-0000-7000-8000-e00000000001"),
    start: Month.make("2026-11"),
    startedAt: "2026-10-30T20:00:00.000Z",
    syncedAt: null,
    planName: null,
    error: null,
    audit: null
  }
}

export const notConnected: YnabCopy = { connected: null, problem: null, copy: null }

export const connected: YnabCopy = { connected: "Household", problem: null, copy: null }

export const drifting: YnabCopy = {
  ...copying,
  copy: {
    budgetId: BudgetId.make("01900000-0000-7000-8000-e00000000001"),
    start: Month.make("2026-11"),
    startedAt: "2026-10-30T20:00:00.000Z",
    syncedAt: "2026-11-02T14:15:00.000Z",
    planName: "Household",
    error: "YNAB refused the request (429): Too many requests",
    audit: {
      month: Month.make("2026-11"),
      differences: [
        { what: "account", name: "Chequing", field: "cleared", ynab: 1250000, budget: 1210000 },
        { what: "category", name: "Groceries", field: "available", ynab: 230000, budget: 270000 },
        { what: "ready", name: "Ready to Assign", field: "ready", ynab: 0, budget: 40000 }
      ]
    }
  }
}

export const budget: BudgetData = {
  name: BudgetName.make("My Budget"),
  firstMonth: Month.make("2026-01"),
  enteredCleared: true,
  today: Day.make("2026-02-15"),
  accounts: SampleAccounts.accounts,
  groups: SampleBudget.groups,
  month: SampleBudget.february,
  ahead: SampleBudget.ahead,
  transactions: SampleAccounts.transactions,
  scheduled: SampleAccounts.scheduled,
  balances: [],
  activity: [],
  payees: SamplePayees.payees,
  siteIcons: SamplePayees.siteIcons
}

export const otherBudget = BudgetId.make("01900000-0000-7000-8000-e00000000002")

export const unstartedBudget = BudgetId.make("01900000-0000-7000-8000-e00000000003")

export const budgets: BudgetList = {
  open: BudgetId.make("01900000-0000-7000-8000-e00000000001"),
  budgets: [
    { id: BudgetId.make("01900000-0000-7000-8000-e00000000001"), name: BudgetName.make("My Budget") },
    { id: otherBudget, name: BudgetName.make("Household 2025") },
    { id: unstartedBudget, name: null }
  ]
}

export const data = (
  appearance: Appearance = defaultPreferences.appearance,
  ynab: YnabCopy = copying,
  started: Option.Option<BudgetData> = Option.some(budget)
): Data => ({
  ynab,
  budgets: Option.isSome(started) ? budgets : { ...budgets, open: unstartedBudget },
  budget: started,
  profile: {
    profile: {
      userId: UserId.make("01900000-0000-7000-8000-e00000000001"),
      displayName: DisplayName.make("Shane"),
      username: Username.make("shane"),
      preferences: { ...defaultPreferences, appearance }
    },
    tokens: [
      {
        id: ApiTokenId.make("01900000-0000-7000-8000-d00000000001"),
        name: ApiTokenName.make("Claude Code"),
        createdAt: DateTime.makeUnsafe("2026-10-01T12:00:00Z")
      }
    ]
  }
})
