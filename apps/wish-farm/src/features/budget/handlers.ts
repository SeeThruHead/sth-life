import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import * as Contract from "./contract.ts"
import * as Steps from "./steps.ts"

export const connectBudget = Handler.prepared(Contract.ConnectBudget, Steps.verifyBudget, Steps.rememberBudget)
export const disconnectBudget = Handler.make(Contract.DisconnectBudget, Steps.disconnectBudget)
export const getBudgetConnection = Handler.make(Contract.GetBudgetConnection, Steps.getBudgetConnection)

export const refreshFromBudget = Handler.prepared(
  Contract.RefreshFromBudget,
  Steps.fetchBudget,
  Steps.refreshFromBudget
)

export const getBudgetCategories = Handler.prepared(
  Contract.GetBudgetCategories,
  Steps.fetchCategories,
  Steps.budgetCategories
)

export const setBudgetSync = Handler.make(Contract.SetBudgetSync, Steps.setBudgetSync)
export const keepBudgetInStep = Handler.make(Contract.KeepBudgetInStep, Steps.keepBudgetInStep)

export const BudgetHandlers = Contract.BudgetApi.toLayer({
  ConnectBudget: connectBudget.run,
  DisconnectBudget: disconnectBudget.run,
  GetBudgetConnection: getBudgetConnection.run,
  GetBudgetCategories: getBudgetCategories.run,
  RefreshFromBudget: refreshFromBudget.run,
  SetBudgetSync: setBudgetSync.run,
  KeepBudgetInStep: keepBudgetInStep.run
})

export const BudgetToolHandlers = Contract.BudgetTools.toLayer(
  Effect.all({
    ConnectBudget: Transport.tool(connectBudget),
    DisconnectBudget: Transport.tool(disconnectBudget),
    GetBudgetConnection: Transport.tool(getBudgetConnection),
    GetBudgetCategories: Transport.tool(getBudgetCategories),
    RefreshFromBudget: Transport.tool(refreshFromBudget),
    SetBudgetSync: Transport.tool(setBudgetSync),
    KeepBudgetInStep: Transport.tool(keepBudgetInStep)
  })
)
