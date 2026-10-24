import { Toolkit } from "effect/ai"
import { GetProfile, UpdatePreferences } from "../features/account/contract.ts"
import * as Plan from "../features/plan/contract.ts"

export const Tools = Toolkit.make(
  GetProfile.tool,
  UpdatePreferences.tool,
  Plan.GetPlan.tool,
  Plan.GetForecast.tool,
  Plan.SetPaySchedule.tool,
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
