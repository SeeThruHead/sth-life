import { Toolkit } from "effect/ai"
import { AdminStatus, BackUpNow, RestoreBackup } from "@sth-life/framework/AdminBackupContract.ts"
import { GetProfile, UpdatePreferences } from "../features/account/contract.ts"
import * as Plan from "../features/plan/contract.ts"
import * as Budget from "../features/budget/contract.ts"

export const Tools = Toolkit.make(
  GetProfile.tool,
  AdminStatus.tool,
  BackUpNow.tool,
  RestoreBackup.tool,
  UpdatePreferences.tool,
  Budget.ConnectBudget.tool,
  Budget.DisconnectBudget.tool,
  Budget.GetBudgetConnection.tool,
  Budget.RefreshFromBudget.tool,
  Budget.SetBudgetSync.tool,
  Budget.KeepBudgetInStep.tool,
  Plan.GetPlan.tool,
  Plan.GetForecast.tool,
  Plan.SetPaySchedule.tool,
  Plan.SetAllocation.tool,
  Plan.CountCash.tool,
  Plan.AddLumpSum.tool,
  Plan.RemoveLumpSum.tool,
  Plan.AddExpense.tool,
  Plan.AddIncome.tool,
  Plan.ChangeIncome.tool,
  Plan.RemoveIncome.tool,
  Plan.ChangeExpense.tool,
  Plan.ChangeExpenseAmount.tool,
  Plan.EndExpense.tool,
  Plan.RemoveExpense.tool,
  Plan.AddWish.tool,
  Plan.ChangeWish.tool,
  Plan.ReorderWishes.tool,
  Plan.CloseWish.tool
)
