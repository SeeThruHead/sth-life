import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { AssignMoney, GetMonth, MoneyApi, MoneyTools, MoveMoney } from "./contract.ts"
import * as Steps from "./steps.ts"

export const assignMoney = Handler.make(AssignMoney, Steps.assignMoney)

export const moveMoney = Handler.make(MoveMoney, Steps.moveMoney)

export const getMonth = Handler.make(GetMonth, Steps.getMonth)

export const MoneyHandlers = MoneyApi.toLayer({
  AssignMoney: assignMoney.run,
  MoveMoney: moveMoney.run,
  GetMonth: getMonth.run
})

export const MoneyToolHandlers = MoneyTools.toLayer(
  Effect.all({
    AssignMoney: Transport.tool(assignMoney),
    MoveMoney: Transport.tool(moveMoney),
    GetMonth: Transport.tool(getMonth)
  })
)
