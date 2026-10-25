import { RpcGroup } from "effect/rpc"
import { AdminStatus, BackUpNow, RestoreBackup } from "@sth-life/framework/AdminBackupContract.ts"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "../features/account/contract.ts"
import * as Plan from "../features/plan/contract.ts"
import * as Budget from "../features/budget/contract.ts"

export const Api = RpcGroup.make(
  GetProfile.rpc,
  AdminStatus.rpc,
  BackUpNow.rpc,
  RestoreBackup.rpc,
  UpdatePreferences.rpc,
  CreateApiToken.rpc,
  RevokeApiToken.rpc,
  Budget.ConnectBudget.rpc,
  Budget.DisconnectBudget.rpc,
  Budget.GetBudgetConnection.rpc,
  Budget.RefreshFromBudget.rpc,
  Budget.SetBudgetSync.rpc,
  Budget.KeepBudgetInStep.rpc,
  Plan.GetPlan.rpc,
  Plan.GetForecast.rpc,
  Plan.SetPaySchedule.rpc,
  Plan.SetAllocation.rpc,
  Plan.CountCash.rpc,
  Plan.AddLumpSum.rpc,
  Plan.RemoveLumpSum.rpc,
  Plan.AddExpense.rpc,
  Plan.AddIncome.rpc,
  Plan.ChangeIncome.rpc,
  Plan.RemoveIncome.rpc,
  Plan.ChangeExpense.rpc,
  Plan.ChangeExpenseAmount.rpc,
  Plan.EndExpense.rpc,
  Plan.RemoveExpense.rpc,
  Plan.AddWish.rpc,
  Plan.ChangeWish.rpc,
  Plan.ReorderWishes.rpc,
  Plan.CloseWish.rpc
)
