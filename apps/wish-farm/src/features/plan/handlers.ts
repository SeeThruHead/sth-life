import * as Handler from "@sth-life/framework/Handler.ts"
import * as Contract from "./contract.ts"
import * as Steps from "./steps.ts"

export const getPlan = Handler.make(Contract.GetPlan, Steps.getPlan)
export const getForecast = Handler.make(Contract.GetForecast, Steps.getForecast)
export const setPaySchedule = Handler.make(Contract.SetPaySchedule, Steps.setPaySchedule)

export const setAllocation = Handler.make(Contract.SetAllocation, Steps.setAllocation)
export const countCash = Handler.make(Contract.CountCash, Steps.countCash)
export const addLumpSum = Handler.make(Contract.AddLumpSum, Steps.addLumpSum)
export const removeLumpSum = Handler.make(Contract.RemoveLumpSum, Steps.removeLumpSum)
export const addExpense = Handler.make(Contract.AddExpense, Steps.addExpense)
export const addIncome = Handler.make(Contract.AddIncome, Steps.addIncome)
export const changeIncome = Handler.make(Contract.ChangeIncome, Steps.changeIncome)
export const removeIncome = Handler.make(Contract.RemoveIncome, Steps.removeIncome)
export const changeExpense = Handler.make(Contract.ChangeExpense, Steps.changeExpense)
export const changeExpenseAmount = Handler.make(Contract.ChangeExpenseAmount, Steps.changeExpenseAmount)
export const endExpense = Handler.make(Contract.EndExpense, Steps.endExpense)
export const removeExpense = Handler.make(Contract.RemoveExpense, Steps.removeExpense)
export const addWish = Handler.make(Contract.AddWish, Steps.addWish)
export const changeWish = Handler.make(Contract.ChangeWish, Steps.changeWish)
export const reorderWishes = Handler.make(Contract.ReorderWishes, Steps.reorderWishes)
export const closeWish = Handler.make(Contract.CloseWish, Steps.closeWish)
