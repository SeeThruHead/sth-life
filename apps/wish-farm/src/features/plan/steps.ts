import { Effect, Option } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { addMonths, monthStart } from "../../kernel/Calendar.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { Plan } from "../../domains/plan/Plan.ts"
import { forecastView } from "../../domains/plan/Forecast.ts"
import { defaultAllocation } from "../../domains/plan/Allocation.ts"
import type {
  AddExpense,
  AddLumpSum,
  AddWish,
  AddIncome,
  ChangeExpense,
  ChangeIncome,
  RemoveIncome,
  ChangeExpenseAmount,
  ChangeWish,
  CloseWish,
  PickPurchase,
  CountCash,
  EndExpense,
  GetForecast,
  RemoveExpense,
  RemoveLumpSum,
  ReorderWishes,
  SetAllocation,
  SetPaySchedule
} from "./contract.ts"

const caller = Effect.gen(function* () {
  const actor = yield* Actor
  const identity = yield* Identity

  return { userId: actor.userId, today: yield* identity.today(actor.userId), plan: yield* Plan }
})

export const getPlan = Effect.fnUntraced(function* () {
  const { userId, today, plan } = yield* caller
  const saved = yield* plan.saved(userId)

  return {
    today,
    schedule: Option.getOrNull(saved.schedule),
    cash: Option.getOrNull(saved.cash),
    lumpSums: saved.lumpSums,
    incomes: saved.incomes,
    expenses: saved.expenses,
    wishes: saved.wishes,
    allocation: Option.getOrElse(saved.allocation, () => defaultAllocation),
    unmatched: saved.unmatched
  }
})

export const pickPurchase = Effect.fnUntraced(function* (input: Action.Input<typeof PickPurchase>) {
  const { userId, plan } = yield* caller

  yield* plan.pickPurchase(userId, { lineId: input.lineId, wishId: input.wishId })
})

export const getForecast = Effect.fnUntraced(function* (input: Action.Input<typeof GetForecast>) {
  const { userId, today, plan } = yield* caller
  const until = addMonths(today, input.months ?? 36)
  const saved = yield* plan.saved(userId)

  return forecastView(
    {
      ...saved,
      schedule: Option.getOrNull(saved.schedule),
      cash: Option.getOrNull(saved.cash),
      allocation: Option.getOrNull(saved.allocation)
    },
    today,
    until
  )
})

export const setAllocation = Effect.fnUntraced(function* (input: Action.Input<typeof SetAllocation>) {
  const { userId, plan } = yield* caller

  return yield* plan.setAllocation(userId, input)
})

export const addIncome = Effect.fnUntraced(function* (input: Action.Input<typeof AddIncome>) {
  const { userId, today, plan } = yield* caller
  const startsOn = input.startsOn ?? today

  if (input.replacesPaySchedule === true) yield* plan.clearSchedule(userId)

  return yield* plan.addIncome(userId, {
    name: input.name,
    cadence: input.cadence,
    landing: input.landing ?? "onTheDay",
    amounts: [{ from: startsOn, amount: input.amount }],
    startsOn,
    ...(input.endsOn === undefined ? {} : { endsOn: input.endsOn }),
    ...(input.estimate === true ? { estimate: true } : {})
  })
})

export const changeIncome = Effect.fnUntraced(function* ({
  incomeId,
  amount,
  ...details
}: Action.Input<typeof ChangeIncome>) {
  const { userId, today, plan } = yield* caller

  return yield* plan.changeIncome(userId, incomeId, details, amount, today)
})

export const removeIncome = Effect.fnUntraced(function* (input: Action.Input<typeof RemoveIncome>) {
  const { userId, plan } = yield* caller

  return yield* plan.removeIncome(userId, input.incomeId)
})

export const setPaySchedule = Effect.fnUntraced(function* (input: Action.Input<typeof SetPaySchedule>) {
  const { userId, plan } = yield* caller

  return yield* plan.setSchedule(userId, input)
})

export const countCash = Effect.fnUntraced(function* (input: Action.Input<typeof CountCash>) {
  const { userId, today, plan } = yield* caller

  return yield* plan.countCash(userId, { cash: input.cash, floor: input.floor, countedOn: today })
})

export const addLumpSum = Effect.fnUntraced(function* (input: Action.Input<typeof AddLumpSum>) {
  const { userId, plan } = yield* caller

  return yield* plan.addLumpSum(userId, input)
})

export const removeLumpSum = Effect.fnUntraced(function* (input: Action.Input<typeof RemoveLumpSum>) {
  const { userId, plan } = yield* caller

  yield* plan.removeLumpSum(userId, input.lumpSumId)
})

export const addExpense = Effect.fnUntraced(function* (input: Action.Input<typeof AddExpense>) {
  const { userId, today, plan } = yield* caller
  const startsOn = input.startsOn ?? today

  return yield* plan.addExpense(userId, {
    name: input.name,
    kind: input.kind,
    cadence: input.cadence,
    amounts: [{ from: startsOn, amount: input.amount }],
    startsOn,
    ...(input.endsOn === undefined ? {} : { endsOn: input.endsOn }),
    ...(input.balance === undefined ? {} : { balance: input.balance }),
    ...(input.categoryId === undefined ? {} : { categoryId: input.categoryId })
  })
})

export const changeExpense = Effect.fnUntraced(function* ({
  expenseId,
  ...details
}: Action.Input<typeof ChangeExpense>) {
  const { userId, plan } = yield* caller

  return yield* plan.changeExpense(userId, expenseId, details)
})

export const changeExpenseAmount = Effect.fnUntraced(function* (input: Action.Input<typeof ChangeExpenseAmount>) {
  const { userId, plan } = yield* caller

  return yield* plan.changeExpenseAmount(userId, input.expenseId, input.amount, input.from)
})

export const endExpense = Effect.fnUntraced(function* (input: Action.Input<typeof EndExpense>) {
  const { userId, today, plan } = yield* caller

  return yield* plan.endExpense(userId, input.expenseId, input.on ?? today)
})

export const removeExpense = Effect.fnUntraced(function* (input: Action.Input<typeof RemoveExpense>) {
  const { userId, plan } = yield* caller

  yield* plan.removeExpense(userId, input.expenseId)
})

export const addWish = Effect.fnUntraced(function* (input: Action.Input<typeof AddWish>) {
  const { userId, today, plan } = yield* caller

  return yield* plan.addWish(userId, {
    since: monthStart(today),
    name: input.name,
    cost: input.cost,
    after: input.after ?? [],
    ...(input.deadline === undefined ? {} : { deadline: input.deadline }),
    ...(input.startsOn === undefined ? {} : { startsOn: input.startsOn }),
    ...(input.kind === undefined ? {} : { kind: input.kind })
  })
})

export const changeWish = Effect.fnUntraced(function* (input: Action.Input<typeof ChangeWish>) {
  const { userId, plan } = yield* caller
  const { wishId, ...change } = input

  return yield* plan.changeWish(userId, wishId, change)
})

export const reorderWishes = Effect.fnUntraced(function* (input: Action.Input<typeof ReorderWishes>) {
  const { userId, plan } = yield* caller

  return yield* plan.reorderWishes(userId, input.order)
})

export const closeWish = Effect.fnUntraced(function* (input: Action.Input<typeof CloseWish>) {
  const { userId, today, plan } = yield* caller

  yield* plan.closeWish(userId, input.wishId, input.on ?? today, input.outcome)
})
