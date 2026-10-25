import { Effect } from "effect"
import { adminStatus, backUpNow, restoreBackup } from "@sth-life/framework/AdminBackup.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "../features/account/handlers.ts"
import * as Plan from "../features/plan/handlers.ts"
import * as Budget from "../features/budget/handlers.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { Api } from "./Api.ts"
import { Tools } from "./Tools.ts"

export const RpcHandlers = Api.toLayer({
  GetProfile: getProfile.run,
  AdminStatus: adminStatus.run,
  BackUpNow: backUpNow.run,
  RestoreBackup: restoreBackup.run,
  UpdatePreferences: updatePreferences.run,
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run,
  ConnectBudget: Budget.connectBudget.run,
  DisconnectBudget: Budget.disconnectBudget.run,
  GetBudgetConnection: Budget.getBudgetConnection.run,
  RefreshFromBudget: Budget.refreshFromBudget.run,
  SetBudgetSync: Budget.setBudgetSync.run,
  KeepBudgetInStep: Budget.keepBudgetInStep.run,
  GetPlan: Plan.getPlan.run,
  GetForecast: Plan.getForecast.run,
  SetPaySchedule: Plan.setPaySchedule.run,
  SetAllocation: Plan.setAllocation.run,
  CountCash: Plan.countCash.run,
  AddLumpSum: Plan.addLumpSum.run,
  RemoveLumpSum: Plan.removeLumpSum.run,
  AddExpense: Plan.addExpense.run,
  AddIncome: Plan.addIncome.run,
  ChangeIncome: Plan.changeIncome.run,
  RemoveIncome: Plan.removeIncome.run,
  ChangeExpense: Plan.changeExpense.run,
  ChangeExpenseAmount: Plan.changeExpenseAmount.run,
  EndExpense: Plan.endExpense.run,
  RemoveExpense: Plan.removeExpense.run,
  AddWish: Plan.addWish.run,
  ChangeWish: Plan.changeWish.run,
  ReorderWishes: Plan.reorderWishes.run,
  CloseWish: Plan.closeWish.run
})

export const ToolHandlers = Tools.toLayer(
  Effect.all({
    GetProfile: Transport.tool(getProfile),
    AdminStatus: Transport.tool(adminStatus),
    BackUpNow: Transport.tool(backUpNow),
    RestoreBackup: Transport.tool(restoreBackup),
    UpdatePreferences: Transport.tool(updatePreferences),
    ConnectBudget: Transport.tool(Budget.connectBudget),
    DisconnectBudget: Transport.tool(Budget.disconnectBudget),
    GetBudgetConnection: Transport.tool(Budget.getBudgetConnection),
    RefreshFromBudget: Transport.tool(Budget.refreshFromBudget),
    SetBudgetSync: Transport.tool(Budget.setBudgetSync),
    KeepBudgetInStep: Transport.tool(Budget.keepBudgetInStep),
    GetPlan: Transport.tool(Plan.getPlan),
    GetForecast: Transport.tool(Plan.getForecast),
    SetPaySchedule: Transport.tool(Plan.setPaySchedule),
    SetAllocation: Transport.tool(Plan.setAllocation),
    CountCash: Transport.tool(Plan.countCash),
    AddLumpSum: Transport.tool(Plan.addLumpSum),
    RemoveLumpSum: Transport.tool(Plan.removeLumpSum),
    AddExpense: Transport.tool(Plan.addExpense),
    AddIncome: Transport.tool(Plan.addIncome),
    ChangeIncome: Transport.tool(Plan.changeIncome),
    RemoveIncome: Transport.tool(Plan.removeIncome),
    ChangeExpense: Transport.tool(Plan.changeExpense),
    ChangeExpenseAmount: Transport.tool(Plan.changeExpenseAmount),
    EndExpense: Transport.tool(Plan.endExpense),
    RemoveExpense: Transport.tool(Plan.removeExpense),
    AddWish: Transport.tool(Plan.addWish),
    ChangeWish: Transport.tool(Plan.changeWish),
    ReorderWishes: Transport.tool(Plan.reorderWishes),
    CloseWish: Transport.tool(Plan.closeWish)
  })
)
