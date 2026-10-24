import { Effect, Option } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { addMonths } from "../../kernel/Calendar.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { Plan } from "../../domains/plan/Plan.ts"
import { forecast } from "../../domains/plan/Timeline.ts"
import { cents } from "../../kernel/Money.ts"
import type {
  AddExpense,
  AddLumpSum,
  AddWish,
  ChangeExpenseAmount,
  ChangeWish,
  CloseWish,
  CountCash,
  EndExpense,
  GetForecast,
  ForecastView,
  RemoveExpense,
  RemoveLumpSum,
  ReorderWishes,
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
    expenses: saved.expenses,
    wishes: saved.wishes
  }
})

export const getForecast = Effect.fnUntraced(function* (input: Action.Input<typeof GetForecast>) {
  const { userId, today, plan } = yield* caller
  const until = addMonths(today, input.months ?? 36)
  const saved = yield* plan.saved(userId)
  const cash = Option.getOrUndefined(saved.cash)
  const result = forecast({
    today,
    until,
    cash: cash?.cash ?? cents(0),
    floor: cash?.floor ?? cents(0),
    schedule: Option.getOrUndefined(saved.schedule),
    lumpSums: saved.lumpSums,
    expenses: saved.expenses,
    wishes: saved.wishes
  })
  const view: ForecastView = {
    today,
    until,
    funded: saved.wishes.flatMap((wish) => {
      const day = result.funded.get(wish.id)

      return day === undefined ? [] : [{ wishId: wish.id, name: wish.name, day }]
    }),
    waiting: saved.wishes
      .filter((wish) => !result.funded.has(wish.id))
      .map((wish) => ({ wishId: wish.id, name: wish.name })),
    missed: result.missed,
    ended: saved.expenses.flatMap((expense) => {
      const day = result.ended.get(expense.id)

      return day === undefined ? [] : [{ expenseId: expense.id, name: expense.name, day }]
    }),
    ledger: result.ledger,
    cash: result.cash
  }

  return view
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
    ...(input.balance === undefined ? {} : { balance: input.balance })
  })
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
  const { userId, plan } = yield* caller

  return yield* plan.addWish(userId, {
    name: input.name,
    cost: input.cost,
    after: input.after ?? [],
    ...(input.deadline === undefined ? {} : { deadline: input.deadline })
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
