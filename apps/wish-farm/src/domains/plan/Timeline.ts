import { Array as Arr, Option, Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { constant } from "effect/Function"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { dueDates } from "./Expense.ts"
import type { Due, Expense } from "./Expense.ts"
import { incomeDays, paydays } from "./Income.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import { kindOf, priceOf } from "./Wish.ts"
import type { Wish, WishKind } from "./Wish.ts"
import type { Allocation } from "./Allocation.ts"

export type PlanInput = {
  readonly today: Day
  readonly until: Day
  readonly cash: number
  readonly floor: Cents
  readonly schedule: PaySchedule | undefined
  readonly lumpSums: ReadonlyArray<LumpSum>
  readonly incomes: ReadonlyArray<Income>
  readonly expenses: ReadonlyArray<Expense>
  readonly wishes: ReadonlyArray<Wish>
  readonly allocation: Allocation
  readonly held: ReadonlyMap<string, number>
}

const Label = Private.name(Schema.String)

const Amount = Private.amount(Schema.Int)

export const Movement = Schema.Union([
  Schema.TaggedStruct("Income", { label: Label, amount: Amount, once: Schema.Boolean, estimate: Schema.Boolean }),
  Schema.TaggedStruct("Paid", { expenseId: ExpenseId, label: Label, amount: Amount }),
  Schema.TaggedStruct("Saved", {
    wishId: WishId,
    label: Label,
    amount: Amount,
    balance: Amount,
    funded: Schema.Boolean
  }),
  Schema.TaggedStruct("Returned", { wishId: WishId, label: Label, amount: Amount }),
  Schema.TaggedStruct("Ended", {
    expenseId: ExpenseId,
    label: Label,
    reason: Schema.Literals(["paidDown", "paidOff"])
  })
])

export type Movement = typeof Movement.Type

export const LedgerDay = Schema.Struct({ day: Day, movements: Schema.Array(Movement), cash: Amount })

export type LedgerDay = typeof LedgerDay.Type

export type Forecast = {
  readonly ledger: ReadonlyArray<LedgerDay>
  readonly funded: ReadonlyMap<WishId, Day>
  readonly ended: ReadonlyMap<ExpenseId, Day>
  readonly missed: ReadonlyArray<WishId>
  readonly cash: number
  readonly left: ReadonlyMap<WishId, number>
}

type State = {
  readonly cash: number
  readonly saved: ReadonlyMap<WishId, number>
  readonly funded: ReadonlyMap<WishId, Day>
  readonly balances: ReadonlyMap<ExpenseId, number>
  readonly ended: ReadonlyMap<ExpenseId, Day>
  readonly owed: number
  readonly movements: ReadonlyArray<Movement>
}

type Charge = { readonly expense: Expense; readonly amount: number; readonly full: number }

type Earning = { readonly label: string; readonly amount: number; readonly once: boolean; readonly estimate: boolean }

type Calendar = {
  readonly income: ReadonlyMap<Day, ReadonlyArray<Earning>>
  readonly charges: ReadonlyMap<Day, ReadonlyArray<Charge>>
  readonly totals: ReadonlyArray<number>
  readonly billsAhead: ReadonlyMap<string, ReadonlyArray<number>>
  readonly payable: ReadonlyArray<ExpenseId>
  readonly paydays: ReadonlyArray<Day>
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

const categoriesOf = (expense: Expense): ReadonlyArray<string> => [
  ...new Set([...(expense.fundedFrom ?? []), ...(expense.categoryId === undefined ? [] : [expense.categoryId])])
]

type Pools = { readonly left: ReadonlyMap<string, number>; readonly owed: number }

const drawn = (pools: Pools, categoryId: string): Pools => {
  const take = Math.min(pools.owed, valueIn(pools.left, categoryId))

  return {
    left: new Map([...pools.left, [categoryId, valueIn(pools.left, categoryId) - take]]),
    owed: pools.owed - take
  }
}

const fromCategories = (
  held: ReadonlyMap<string, number>,
  dues: ReadonlyArray<readonly [Day, Charge]>
): ReadonlyArray<readonly [Day, Charge]> =>
  dues.reduce<{ readonly left: ReadonlyMap<string, number>; readonly kept: ReadonlyArray<readonly [Day, Charge]> }>(
    (acc, [day, due]) => {
      const pools = categoriesOf(due.expense).reduce(drawn, { left: acc.left, owed: due.amount })

      return { left: pools.left, kept: [...acc.kept, [day, { ...due, amount: pools.owed }] as const] }
    },
    { left: held, kept: [] }
  ).kept

const calendarOf = (input: PlanInput): Calendar => {
  const pay = input.schedule === undefined ? [] : paydays(input.schedule, input.today, input.until)
  const lumps = input.lumpSums.filter((lump) => lump.day >= input.today && lump.day <= input.until)

  const income = groupBy<Earning>([
    ...pay.map(
      (payday) => [payday.day, { label: "Pay", amount: payday.amount, once: false, estimate: false }] as const
    ),
    ...lumps.map((lump) => [lump.day, { label: lump.name, amount: lump.amount, once: true, estimate: false }] as const),
    ...input.incomes.flatMap((entry) =>
      incomeDays(entry, input.today, input.until).map(
        (payday) =>
          [
            payday.day,
            {
              label: entry.name,
              amount: payday.amount,
              once: entry.cadence._tag === "Once",
              estimate: entry.estimate === true
            }
          ] as const
      )
    )
  ])

  const charges = groupBy<Charge>(
    fromCategories(
      input.held,
      input.expenses
        .flatMap((expense) =>
          upToBalance(expense, dueDates(expense, input.today, input.until)).map(
            (due) => [due.day, { expense, amount: due.amount, full: due.amount }] as const
          )
        )
        .toSorted(([a], [b]) => a.localeCompare(b))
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

  return { income, charges, totals, billsAhead, payable, paydays: [...income.keys()].toSorted(), today: input.today }
}

const netBetween = (calendar: Calendar, after: Day, through: Day): number =>
  calendar.totals
    .slice(daysBetween(calendar.today, after) + 1, daysBetween(calendar.today, through) + 1)
    .reduce((sum, total) => sum + total, 0)

const owing = (expense: Expense, day: Day, state: State): boolean => {
  if (state.ended.has(expense.id)) return false

  return expense.balance === undefined || day > expense.balance.asOf
}

const valueIn = <K>(values: ReadonlyMap<K, number>, key: K): number => values.get(key) ?? 0

const cost = (wish: Wish, state: State): number =>
  wish.cost._tag === "Fixed" ? priceOf(wish, wish.cost.amount) : valueIn(state.balances, wish.cost.expenseId)

const remaining = (wish: Wish, state: State): number => Math.max(0, cost(wish, state) - valueIn(state.saved, wish.id))

const pending = (wish: Wish, state: State): boolean => !state.funded.has(wish.id)

const ready = (wish: Wish, state: State, day: Day): boolean => {
  if (wish.startsOn !== undefined && day < wish.startsOn) return false

  return wish.after.every((other) => state.funded.has(other))
}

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
    const left = balance === undefined ? undefined : balance - due.full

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
  const excess = valueIn(state.saved, wish.id) - cost(wish, state)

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

const allowance = (state: State, day: Day, input: PlanInput, calendar: Calendar) =>
  Math.max(0, state.cash - input.floor - heldBackOn(calendar, day, state))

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

const give =
  (day: Day, expenses: ReadonlyArray<Expense>) =>
  (state: State, grant: Grant): State => {
    const wish = grant.wish
    const amount = Math.min(grant.amount, remaining(wish, state))
    const funded = remaining(wish, state) - amount === 0
    const balance = valueIn(state.saved, wish.id) + amount

    const saved = withMovement(
      {
        ...state,
        cash: state.cash - amount,
        saved: new Map([...state.saved, [wish.id, balance]]),
        funded: funded ? new Map([...state.funded, [wish.id, day]]) : state.funded
      },
      { _tag: "Saved", wishId: wish.id, label: wish.name, amount, balance, funded }
    )

    return funded ? endPaidOff(saved, wish, day, expenses) : saved
  }

type Grant = { readonly wish: Wish; readonly amount: number }

type Split = {
  readonly grants: ReadonlyArray<Grant>
  readonly left: number
  readonly need: ReadonlyMap<WishId, number>
}

const paydaysUntil = (calendar: Calendar, day: Day, deadline: Day): number =>
  Math.max(1, calendar.paydays.filter((payday) => payday >= day && payday <= deadline).length)

const granted = (split: Split, wish: Wish, amount: number): Split => {
  const need = valueIn(split.need, wish.id)
  const given = Math.min(amount, need, split.left)

  return given <= 0
    ? split
    : {
        grants: [...split.grants, { wish, amount: given }],
        left: split.left - given,
        need: new Map([...split.need, [wish.id, need - given]])
      }
}

const fill = (split: Split, queue: ReadonlyArray<Wish>, budget: number): Split =>
  queue.reduce(
    (acc, wish) => {
      const next = granted(acc.split, wish, acc.budget)

      return { split: next, budget: acc.budget - (acc.split.left - next.left) }
    },
    { split, budget }
  ).split

const fairShares = (split: Split, queue: ReadonlyArray<Wish>, day: Day, calendar: Calendar, state: State): Split =>
  queue
    .flatMap((wish) => (wish.deadline === undefined || wish.deadline < day ? [] : [{ wish, deadline: wish.deadline }]))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))
    .reduce(
      (acc, { wish, deadline }) => {
        const need = valueIn(acc.split.need, wish.id)
        const due = acc.due + need
        const must = due - netBetween(calendar, day, deadline) + heldBackOn(calendar, deadline, state) - acc.given
        const even = Math.ceil(need / paydaysUntil(calendar, day, deadline))
        const next = granted(acc.split, wish, Math.max(even, must))

        return { split: next, due, given: acc.given + (acc.split.left - next.left) }
      },
      { split, due: 0, given: 0 }
    ).split

const neededBy = (split: Split, queue: ReadonlyArray<Wish>): number =>
  queue.reduce((sum, wish) => sum + valueIn(split.need, wish.id), 0)

type Sides = { readonly treats: number; readonly savings: number; readonly owed: number }

const sidesOf = (
  rest: number,
  split: Split,
  queues: { readonly [kind in WishKind]: ReadonlyArray<Wish> },
  allocation: Allocation,
  owed: number
): Sides => {
  if (neededBy(split, queues.saving) === 0) return { treats: rest, savings: 0, owed: 0 }

  if (neededBy(split, queues.treat) === 0) return { treats: 0, savings: rest, owed: 0 }
  const share = Math.round((rest * allocation.treatShare) / 100)
  const repaid = Math.min(owed, share)
  const treats = share - repaid
  const savings = rest - treats
  const current = Math.min(...queues.treat.slice(0, 1).map((wish) => valueIn(split.need, wish.id)))
  const borrowed = current - treats

  if (borrowed <= 0 || borrowed > Math.min(allocation.borrowLimit, savings))
    return { treats, savings, owed: owed - repaid }

  return { treats: current, savings: savings - borrowed, owed: owed - repaid + borrowed }
}

const allocate = (
  state: State,
  day: Day,
  input: PlanInput,
  calendar: Calendar,
  wishes: ReadonlyArray<Wish>
): { readonly grants: ReadonlyArray<Grant>; readonly owed: number } => {
  const queue = wishes.filter((wish) => pending(wish, state) && ready(wish, state, day))

  const start: Split = {
    grants: queue.filter((wish) => remaining(wish, state) === 0).map((wish) => ({ wish, amount: 0 })),
    left: allowance(state, day, input, calendar),
    need: new Map(queue.map((wish) => [wish.id, remaining(wish, state)]))
  }

  const dated = fairShares(start, queue, day, calendar, state)

  const queues = {
    treat: queue.filter((wish) => kindOf(wish) === "treat" && valueIn(dated.need, wish.id) > 0),
    saving: queue.filter((wish) => kindOf(wish) === "saving" && valueIn(dated.need, wish.id) > 0)
  }

  const sides = sidesOf(dated.left, dated, queues, input.allocation, state.owed)
  const split = fill(fill(dated, queues.treat, sides.treats), queues.saving, sides.savings)

  return { grants: split.grants, owed: sides.owed }
}

const settle = (day: Day, input: PlanInput, calendar: Calendar, wishes: ReadonlyArray<Wish>, state: State): State => {
  const { grants, owed } = allocate(state, day, input, calendar, wishes)
  const next = grants.reduce(give(day, input.expenses), { ...state, owed })

  return next.movements.length === state.movements.length ? next : settle(day, input, calendar, wishes, next)
}

const openingBalances = (input: PlanInput): ReadonlyMap<ExpenseId, number> =>
  new Map(
    input.expenses.flatMap((expense) =>
      expense.balance === undefined ? [] : [[expense.id, expense.balance.amount] as const]
    )
  )

const startingCost = (wish: Wish, input: PlanInput): number =>
  wish.cost._tag === "Fixed" ? priceOf(wish, wish.cost.amount) : (openingBalances(input).get(wish.cost.expenseId) ?? 0)

export const forecast = (input: PlanInput): Forecast => {
  const calendar = calendarOf(input)
  const wishes = input.wishes.toSorted((a, b) => a.priority - b.priority)

  const start: State = {
    cash: input.cash,
    saved: new Map(input.wishes.map((wish) => [wish.id, Math.min(wish.saved?.amount ?? 0, startingCost(wish, input))])),
    funded: new Map(),
    balances: openingBalances(input),
    ended: new Map(),
    owed: 0,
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

  const left = new Map(wishes.filter((wish) => pending(wish, state)).map((wish) => [wish.id, remaining(wish, state)]))

  return { ledger, funded: state.funded, ended: state.ended, missed, cash: state.cash, left }
}
