import * as Handler from "@sth-life/framework/Handler.ts"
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
export const setBudgetSync = Handler.make(Contract.SetBudgetSync, Steps.setBudgetSync)
export const keepBudgetInStep = Handler.make(Contract.KeepBudgetInStep, Steps.keepBudgetInStep)
