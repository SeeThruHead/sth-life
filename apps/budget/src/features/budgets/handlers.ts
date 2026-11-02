import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import {
  BudgetsApi,
  BudgetsTools,
  CopyBudget,
  DeleteBudget,
  ListBudgets,
  NewBudget,
  OpenBudget,
  RenameBudget
} from "./contract.ts"
import * as Steps from "./steps.ts"

export const listBudgets = Handler.make(ListBudgets, Steps.listBudgets)

export const openBudget = Handler.make(OpenBudget, Steps.openBudget)

export const newBudget = Handler.make(NewBudget, Steps.newBudget)

export const copyBudget = Handler.make(CopyBudget, Steps.copyBudget)

export const renameBudget = Handler.make(RenameBudget, Steps.renameBudget)

export const deleteBudget = Handler.make(DeleteBudget, Steps.deleteBudget)

export const BudgetsHandlers = BudgetsApi.toLayer({
  ListBudgets: listBudgets.run,
  OpenBudget: openBudget.run,
  NewBudget: newBudget.run,
  CopyBudget: copyBudget.run,
  RenameBudget: renameBudget.run,
  DeleteBudget: deleteBudget.run
})

export const BudgetsToolHandlers = BudgetsTools.toLayer(
  Effect.all({
    ListBudgets: Transport.tool(listBudgets),
    OpenBudget: Transport.tool(openBudget),
    NewBudget: Transport.tool(newBudget),
    CopyBudget: Transport.tool(copyBudget),
    RenameBudget: Transport.tool(renameBudget),
    DeleteBudget: Transport.tool(deleteBudget)
  })
)
