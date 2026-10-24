import { Array as Arr, Option, Schema } from "effect"
import { constant } from "effect/Function"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { dueDates } from "./Expense.ts"
import type { Due, Expense } from "./Expense.ts"
import { incomeDays, paydays } from "./Income.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import type { Wish } from "./Wish.ts"

export type PlanInput = {
  readonly today: Day
  readonly until: Day
  readonly cash: Cents
  readonly floor: Cents
  readonly schedule: PaySchedule | undefined
  readonly lumpSums: ReadonlyArray<LumpSum>
  readonly incomes: ReadonlyArray<Income>
  readonly expenses: ReadonlyArray<Expense>
  readonly wishes: ReadonlyArray<Wish>
}

export const Movement = Schema.Union([
  Schema.TaggedStruct("Income", { label: Schema.String, amount: Schema.Int, once: Schema.Boolean }),
  Schema.TaggedStruct("Paid", { expenseId: ExpenseId, label: Schema.String, amount: Schema.Int }),
  Schema.TaggedStruct("Saved", { wishId: WishId, label: Schema.String, amount: Schema.Int, funded: Schema.Boolean }),
  Schema.TaggedStruct("Returned", { wishId: WishId, label: Schema.String, amount: Schema.Int }),
  Schema.TaggedStruct("Ended", {
    expenseId: ExpenseId,
    label: Schema.String,
    reason: Schema.Literals(["paidDown", "paidOff"])
  })
])
export type Movement = typeof Movement.Type

export const LedgerDay = Schema.Struct({ day: Day, movements: Schema.Array(Movement), cash: Schema.Int })
export type LedgerDay = typeof LedgerDay.Type

export type Forecast = {
  readonly ledger: ReadonlyArray<LedgerDay>
  readonly funded: ReadonlyMap<WishId, Day>
  readonly ended: ReadonlyMap<ExpenseId, Day>
  readonly missed: ReadonlyArray<WishId>
  readonly cash: number
}

type State = {
  readonly cash: number
  readonly saved: ReadonlyMap<WishId, number>
  readonly funded: ReadonlyMap<WishId, Day>
  readonly balances: ReadonlyMap<ExpenseId, number>
  readonly ended: ReadonlyMap<ExpenseId, Day>
  readonly movements: ReadonlyArray<Movement>
}

type Charge = { readonly expense: Expense; readonly amount: number }

type Earning = { readonly label: string; readonly amount: number; readonly once: boolean }

type Calendar = {
  readonly income: ReadonlyMap<Day, ReadonlyArray<Earning>>
  readonly charges: ReadonlyMap<Day, ReadonlyArray<Charge>>
  readonly totals: ReadonlyArray<number>
  readonly billsAhead: ReadonlyMap<string, ReadonlyArray<number>>
  readonly payable: ReadonlyArray<ExpenseId>
  readonly today: Day
}

const groupBy = <A>(items: ReadonlyArray<readonly [Day, A]>): ReadonlyMap<Day, ReadonlyArray<A>> =>
  items.reduce(
    (groups, [day, item]) => new Map([...groups, [day, [...(groups.get(day) ?? []), item]]]),
    new Map<Day, ReadonlyArray<A>>()
  )

const daysFrom = (from: Day, to: Day): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(from, to) + 1 }, (_, index) => addDays(from, index))

const upToBalance = (expense: Expense, dues: ReadonlyArray<Due>): ReadonlyArray<Due> => {
  const balance = expense.balance
  if (balance === undefined) return dues

  return dues
    .filter((due) => due.day > balance.asOf)
    .reduce<{ readonly left: number; readonly kept: ReadonlyArray<Due> }>(
      (acc, due) => {
        const amount = Math.min(due.amount, acc.left)

        return amount <= 0
          ? acc
          : { left: acc.left - amount, kept: [...acc.kept, { day: due.day, amount: cents(amount) }] }
      },
      { left: balance.amount, kept: [] }
    ).kept
}

const subsetsOf = <A>(items: ReadonlyArray<A>): ReadonlyArray<ReadonlyArray<A>> =>
  items.reduce<ReadonlyArray<ReadonlyArray<A>>>((sets, item) => [...sets, ...sets.map((set) => [...set, item])], [[]])

const keyOf = (paid: ReadonlyArray<ExpenseId>): string => paid.join(",")

type Flow = { readonly earned: number; readonly owed: number }

const deepestDip = (flows: ReadonlyArray<Flow>): ReadonlyArray<number> =>
  flows.reduceRight<{ readonly ahead: ReadonlyArray<number>; readonly carry: number }>(
    (acc, flow) => ({ ahead: [acc.carry, ...acc.ahead], carry: Math.max(0, flow.owed - flow.earned + acc.carry) }),
    { ahead: [], carry: 0 }
  ).ahead

const calendarOf = (input: PlanInput): Calendar => {
  const pay = input.schedule === undefined ? [] : paydays(input.schedule, input.today, input.until)
  const lumps = input.lumpSums.filter((lump) => lump.day >= input.today && lump.day <= input.until)
  const income = groupBy<Earning>([
    ...pay.map((payday) => [payday.day, { label: "Pay", amount: payday.amount, once: false }] as const),
    ...lumps.map((lump) => [lump.day, { label: lump.name, amount: lump.amount, once: true }] as const),
    ...input.incomes.flatMap((entry) =>
      incomeDays(entry, input.today, input.until).map(
        (payday) =>
          [payday.day, { label: entry.name, amount: payday.amount, once: entry.cadence._tag === "Once" }] as const
      )
    )
  ])
  const charges = groupBy<Charge>(
    input.expenses.flatMap((expense) =>
      upToBalance(expense, dueDates(expense, input.today, input.until)).map(
        (due) => [due.day, { expense, amount: due.amount }] as const
      )
    )
  )
  const days = daysFrom(input.today, input.until)
  const flowsWithout = (paid: ReadonlySet<ExpenseId>): ReadonlyArray<Flow> =>
    days.map((day) => ({
      earned: (income.get(day) ?? []).reduce((sum, earning) => sum + earning.amount, 0),
      owed: (charges.get(day) ?? [])
        .filter((due) => !paid.has(due.expense.id))
        .reduce((sum, due) => sum + due.amount, 0)
    }))
  const totals = flowsWithout(new Set()).map((flow) => flow.earned - flow.owed)
  const payable = [
    ...new Set(input.wishes.flatMap((wish) => (wish.cost._tag === "PaysOff" ? [wish.cost.expenseId] : [])))
  ].toSorted()
  const billsAhead = new Map(
    subsetsOf(payable).map((paid) => [keyOf(paid), deepestDip(flowsWithout(new Set(paid)))] as const)
  )

  return { income, charges, totals, billsAhead, payable, today: input.today }
}

const netBetween = (calendar: Calendar, after: Day, through: Day): number =>
  calendar.totals
    .slice(daysBetween(calendar.today, after) + 1, daysBetween(calendar.today, through) + 1)
    .reduce((sum, total) => sum + total, 0)

const owing = (expense: Expense, day: Day, state: State): boolean => {
  if (state.ended.has(expense.id)) return false

  return expense.balance === undefined || day > expense.balance.asOf
}

const cost = (wish: Wish, state: State): number =>
  wish.cost._tag === "Fixed" ? wish.cost.amount : (state.balances.get(wish.cost.expenseId) ?? 0)

const remaining = (wish: Wish, state: State): number => Math.max(0, cost(wish, state) - (state.saved.get(wish.id) ?? 0))

const pending = (wish: Wish, state: State): boolean => !state.funded.has(wish.id)

const ready = (wish: Wish, state: State): boolean => wish.after.every((other) => state.funded.has(other))

const withMovement = (state: State, movement: Movement): State => ({
  ...state,
  movements: [...state.movements, movement]
})

const charge =
  (day: Day) =>
  (state: State, due: Charge): State => {
    if (!owing(due.expense, day, state)) return state
    const balance = state.balances.get(due.expense.id)
    const amount = due.amount
    const left = balance === undefined ? undefined : balance - amount
    const paid = withMovement(
      {
        ...state,
        cash: state.cash - amount,
        balances: left === undefined ? state.balances : new Map([...state.balances, [due.expense.id, left]])
      },
      { _tag: "Paid", expenseId: due.expense.id, label: due.expense.name, amount }
    )
    if (left !== 0) return paid

    return withMovement(
      { ...paid, ended: new Map([...paid.ended, [due.expense.id, day]]) },
      { _tag: "Ended", expenseId: due.expense.id, label: due.expense.name, reason: "paidDown" }
    )
  }

const returnExcess = (state: State, wish: Wish): State => {
  const excess = (state.saved.get(wish.id) ?? 0) - cost(wish, state)
  if (!pending(wish, state) || excess <= 0) return state

  return withMovement(
    { ...state, cash: state.cash + excess, saved: new Map([...state.saved, [wish.id, cost(wish, state)]]) },
    { _tag: "Returned", wishId: wish.id, label: wish.name, amount: excess }
  )
}

const heldBackOn = (calendar: Calendar, day: Day, state: State): number => {
  const paid = calendar.payable.filter((id) => state.ended.has(id))
  const ahead = Option.fromNullishOr(calendar.billsAhead.get(keyOf(paid)))

  return Option.getOrElse(
    Option.flatMap(ahead, (each) => Arr.get(each, daysBetween(calendar.today, day))),
    constant(0)
  )
}

const before = (deadline: Day, except: Wish): boolean => except.deadline === undefined || deadline < except.deadline

const reserve = (wishes: ReadonlyArray<Wish>, state: State, day: Day, calendar: Calendar, except: Wish): number => {
  const dated = wishes
    .flatMap((wish) => (wish.deadline === undefined ? [] : [{ wish, deadline: wish.deadline }]))
    .filter(({ wish, deadline }) => wish !== except && pending(wish, state) && deadline >= day)
    .filter(({ deadline }) => before(deadline, except))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))

  return dated.reduce(
    (acc, { wish, deadline }) => {
      const needed = acc.needed + remaining(wish, state)
      const short = needed - netBetween(calendar, day, deadline) + heldBackOn(calendar, deadline, state)

      return { needed, held: Math.max(acc.held, short) }
    },
    { needed: 0, held: 0 }
  ).held
}

const allowance = (
  wishes: ReadonlyArray<Wish>,
  wish: Wish,
  state: State,
  day: Day,
  input: PlanInput,
  calendar: Calendar
) => {
  const spendable = Math.max(0, state.cash - input.floor - heldBackOn(calendar, day, state))

  return Math.max(0, spendable - reserve(wishes, state, day, calendar, wish))
}

const endPaidOff = (state: State, wish: Wish, day: Day, expenses: ReadonlyArray<Expense>): State => {
  if (wish.cost._tag !== "PaysOff") return state
  const target = wish.cost.expenseId
  const expense = expenses.find((each) => each.id === target)
  if (expense === undefined || state.ended.has(target)) return state

  return withMovement(
    { ...state, ended: new Map([...state.ended, [target, day]]), balances: new Map([...state.balances, [target, 0]]) },
    { _tag: "Ended", expenseId: target, label: expense.name, reason: "paidOff" }
  )
}

const save =
  (day: Day, input: PlanInput, calendar: Calendar, wishes: ReadonlyArray<Wish>) =>
  (state: State, wish: Wish): State => {
    if (!pending(wish, state) || !ready(wish, state)) return state
    const amount = Math.min(allowance(wishes, wish, state, day, input, calendar), remaining(wish, state))
    const funded = remaining(wish, state) - amount === 0
    if (amount === 0 && !funded) return state
    const saved = withMovement(
      {
        ...state,
        cash: state.cash - amount,
        saved: new Map([...state.saved, [wish.id, (state.saved.get(wish.id) ?? 0) + amount]]),
        funded: funded ? new Map([...state.funded, [wish.id, day]]) : state.funded
      },
      { _tag: "Saved", wishId: wish.id, label: wish.name, amount, funded }
    )

    return funded ? endPaidOff(saved, wish, day, input.expenses) : saved
  }

const settle = (day: Day, input: PlanInput, calendar: Calendar, wishes: ReadonlyArray<Wish>, state: State): State => {
  const next = wishes.reduce(save(day, input, calendar, wishes), state)

  return next.movements.length === state.movements.length ? next : settle(day, input, calendar, wishes, next)
}

const openingBalances = (input: PlanInput): ReadonlyMap<ExpenseId, number> =>
  new Map(
    input.expenses.flatMap((expense) =>
      expense.balance === undefined ? [] : [[expense.id, expense.balance.amount] as const]
    )
  )

export const forecast = (input: PlanInput): Forecast => {
  const calendar = calendarOf(input)
  const wishes = input.wishes.toSorted((a, b) => a.priority - b.priority)
  const start: State = {
    cash: input.cash,
    saved: new Map(),
    funded: new Map(),
    balances: openingBalances(input),
    ended: new Map(),
    movements: []
  }

  const { state, ledger } = daysFrom(input.today, input.until).reduce(
    (acc, day) => {
      const opened: State = { ...acc.state, movements: [] }
      const paid = (calendar.income.get(day) ?? []).reduce(
        (current, earning) =>
          withMovement({ ...current, cash: current.cash + earning.amount }, { _tag: "Income", ...earning }),
        opened
      )
      const charged = (calendar.charges.get(day) ?? []).reduce(charge(day), paid)
      const trimmed = wishes.reduce(returnExcess, charged)
      const saved = settle(day, input, calendar, wishes, trimmed)
      const entry = { day, movements: saved.movements, cash: saved.cash }

      return { state: saved, ledger: saved.movements.length === 0 ? acc.ledger : [...acc.ledger, entry] }
    },
    { state: start, ledger: new Array<LedgerDay>() }
  )

  const missed = wishes
    .flatMap((wish) =>
      wish.deadline === undefined || wish.deadline > input.until ? [] : [{ wish, deadline: wish.deadline }]
    )
    .filter(({ wish, deadline }) => (state.funded.get(wish.id) ?? "9999-12-31") > deadline)
    .map(({ wish }) => wish.id)

  return { ledger, funded: state.funded, ended: state.ended, missed, cash: state.cash }
}
