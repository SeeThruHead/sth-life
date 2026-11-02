import { Effect, Layer } from "effect"
import { Toolkit } from "effect/ai"
import { AccountTools } from "@sth-life/framework/account/contract.ts"
import { AccountHandlers, AccountToolHandlers } from "@sth-life/framework/account/handlers.ts"
import { AdminHandlers, AdminToolHandlers } from "@sth-life/framework/AdminBackup.ts"
import { AdminTools } from "@sth-life/framework/AdminBackupContract.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as App from "@sth-life/platform/App.ts"
import { Budgets } from "../domains/budgets/Budgets.ts"
import { Configuration } from "../domains/configuration/Configuration.ts"
import { Transactions } from "../domains/transactions/Transactions.ts"
import { BudgetsTools } from "../features/budgets/contract.ts"
import { BudgetsHandlers, BudgetsToolHandlers } from "../features/budgets/handlers.ts"
import { ConfigurationTools } from "../features/configuration/contract.ts"
import { ConfigurationHandlers, ConfigurationToolHandlers } from "../features/configuration/handlers.ts"
import { MoneyTools } from "../features/money/contract.ts"
import { MoneyHandlers, MoneyToolHandlers } from "../features/money/handlers.ts"
import { TransactionsTools } from "../features/transactions/contract.ts"
import { TransactionsHandlers, TransactionsToolHandlers } from "../features/transactions/handlers.ts"
import { Ynab } from "../domains/ynab/Ynab.ts"
import { YnabTools } from "../features/ynab/contract.ts"
import { YnabHandlers, YnabToolHandlers } from "../features/ynab/handlers.ts"
import { scheduledSync, syncing } from "../features/ynab/scheduled.ts"
import { scheduledEntering } from "../features/transactions/entering.ts"
import { iconFetching } from "../features/transactions/icons.ts"
import { Api } from "./Api.ts"
import { schema } from "./LiveSchema.ts"
import { migrations } from "./migrations.ts"

export const version = "0.1.0"

export const declaration = {
  name: "budget",
  version,
  migrations,
  live: schema,
  api: Api,
  handlers: Layer.mergeAll(
    AccountHandlers,
    AdminHandlers,
    BudgetsHandlers,
    ConfigurationHandlers,
    MoneyHandlers,
    TransactionsHandlers,
    YnabHandlers
  ),
  tools: Toolkit.merge(
    AccountTools,
    AdminTools,
    BudgetsTools,
    ConfigurationTools,
    MoneyTools,
    TransactionsTools,
    YnabTools
  ),
  toolHandlers: Layer.mergeAll(
    AccountToolHandlers,
    AdminToolHandlers,
    BudgetsToolHandlers,
    ConfigurationToolHandlers,
    MoneyToolHandlers,
    TransactionsToolHandlers,
    YnabToolHandlers
  ),
  domains: Budgets.routing(Layer.mergeAll(Configuration.layer, Transactions.layer, Ynab.layer)),
  deliverers: Effect.zipWith(syncing, iconFetching, (ynab, icons) => [...ynab, ...icons]),
  jobs: Layer.mergeAll(scheduledSync, scheduledEntering),
  newUserPreferences: Life.standardPreferences
}

export const definition = App.make(Life.app(declaration))
