import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import {
  AddCategory,
  AddGroup,
  CloseAccount,
  ConfigurationApi,
  ConfigurationTools,
  CreateBudget,
  GetBudget,
  OpenAccount,
  RenameCategory,
  ReopenAccount,
  SetCategoryHidden,
  SetEnteredCleared,
  SetTarget,
  SnoozeTarget
} from "./contract.ts"
import * as Steps from "./steps.ts"

export const getBudget = Handler.make(GetBudget, Steps.getBudget)

export const createBudget = Handler.make(CreateBudget, Steps.createBudget)

export const setEnteredCleared = Handler.make(SetEnteredCleared, Steps.setEnteredCleared)

export const openAccount = Handler.make(OpenAccount, Steps.openAccount)

export const closeAccount = Handler.make(CloseAccount, Steps.closeAccount)

export const reopenAccount = Handler.make(ReopenAccount, Steps.reopenAccount)

export const addGroup = Handler.make(AddGroup, Steps.addGroup)

export const addCategory = Handler.make(AddCategory, Steps.addCategory)

export const renameCategory = Handler.make(RenameCategory, Steps.renameCategory)

export const setCategoryHidden = Handler.make(SetCategoryHidden, Steps.setCategoryHidden)

export const setTarget = Handler.make(SetTarget, Steps.setTarget)
export const snoozeTarget = Handler.make(SnoozeTarget, Steps.snoozeTarget)

export const ConfigurationHandlers = ConfigurationApi.toLayer({
  GetBudget: getBudget.run,
  CreateBudget: createBudget.run,
  SetEnteredCleared: setEnteredCleared.run,
  OpenAccount: openAccount.run,
  CloseAccount: closeAccount.run,
  ReopenAccount: reopenAccount.run,
  AddGroup: addGroup.run,
  AddCategory: addCategory.run,
  RenameCategory: renameCategory.run,
  SetCategoryHidden: setCategoryHidden.run,
  SetTarget: setTarget.run,
  SnoozeTarget: snoozeTarget.run
})

export const ConfigurationToolHandlers = ConfigurationTools.toLayer(
  Effect.all({
    GetBudget: Transport.tool(getBudget),
    CreateBudget: Transport.tool(createBudget),
    SetEnteredCleared: Transport.tool(setEnteredCleared),
    OpenAccount: Transport.tool(openAccount),
    CloseAccount: Transport.tool(closeAccount),
    ReopenAccount: Transport.tool(reopenAccount),
    AddGroup: Transport.tool(addGroup),
    AddCategory: Transport.tool(addCategory),
    RenameCategory: Transport.tool(renameCategory),
    SetCategoryHidden: Transport.tool(setCategoryHidden),
    SetTarget: Transport.tool(setTarget),
    SnoozeTarget: Transport.tool(snoozeTarget)
  })
)
