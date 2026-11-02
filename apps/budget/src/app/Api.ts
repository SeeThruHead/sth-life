import { AccountApi } from "@sth-life/framework/account/contract.ts"
import { AdminApi } from "@sth-life/framework/AdminBackupContract.ts"
import { BudgetsApi } from "../features/budgets/contract.ts"
import { ConfigurationApi } from "../features/configuration/contract.ts"
import { MoneyApi } from "../features/money/contract.ts"
import { TransactionsApi } from "../features/transactions/contract.ts"
import { YnabApi } from "../features/ynab/contract.ts"

export const Api = AccountApi.merge(AdminApi, BudgetsApi, ConfigurationApi, MoneyApi, TransactionsApi, YnabApi)
