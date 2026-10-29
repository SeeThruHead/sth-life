import { AccountApi } from "@sth-life/framework/account/contract.ts"
import { AdminApi } from "@sth-life/framework/AdminBackupContract.ts"
import { BudgetApi } from "../features/budget/contract.ts"
import { PlanApi } from "../features/plan/contract.ts"
import { RewardsApi } from "../features/rewards/contract.ts"

export const Api = AccountApi.merge(AdminApi, BudgetApi, PlanApi, RewardsApi)
