import { Array as Arr, Context, Effect, Layer, Option, Schema, Struct } from "effect"
import type { SecureRandom } from "effect/crypto"
import type { Day } from "@sth-life/kernel/Day.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { monthStart } from "../../kernel/Calendar.ts"
import { ExpenseId, IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents, SignedCents } from "../../kernel/Money.ts"
import type { Cash, Held } from "./Events.ts"
import { currentWish, fundingOf } from "./Forecast.ts"
import type { Funding } from "./Forecast.ts"
import { ExpenseNotFound, assignedIn, isOver } from "./Expense.ts"
import type { Assigned, Expense } from "./Expense.ts"
import { IncomeNotFound, LumpSumNotFound } from "./Income.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import { mergeExpense, mergeIncome } from "./Linked.ts"
import type { LinkedExpense, LinkedIncome } from "./Linked.ts"
import { PlanRepo } from "./PlanRepo.ts"
import { TaggedPurchase, matchPurchases, settle } from "./Purchase.ts"
import type { MonthAssigned, PurchasePick, SpentLine } from "./Purchase.ts"
import { Wish as WishSchema } from "./Wish.ts"
import type { Saved } from "./PlanRepo.ts"
import { PayoffTaken, Priority, WishNotFound, payoffTaken, sinceOf } from "./Wish.ts"
import type { Wish, WishKind } from "./Wish.ts"
import type { Allocation } from "./Allocation.ts"

export type NewExpense = Omit<Expense, "id">

export type ExpenseDetails = Omit<Expense, "id" | "amounts" | "startsOn">

export type NewIncome = Omit<Income, "id">

export type IncomeDetails = Omit<Income, "id" | "amounts" | "startsOn">

export type FromBudget = {
  readonly savedFor: (wishName: string, since: Day | undefined) => Cents | undefined
  readonly lines: ReadonlyArray<SpentLine>
  readonly categories: ReadonlyArray<{ readonly categoryId: string; readonly name: string }>
  readonly ownCategory: (wishName: string) => string | undefined
  readonly monthsOf: (categoryId: string) => ReadonlyArray<MonthAssigned>
  readonly cash: SignedCents
  readonly held: ReadonlyArray<Held>
  readonly incomes: ReadonlyArray<LinkedIncome>
  readonly expenses: ReadonlyArray<LinkedExpense>
}

export type Synced = {
  readonly bought: ReadonlyArray<string>
  readonly unmatched: number
  readonly incomes: number
  readonly expenses: number
  readonly removed: number
  readonly funding: ReadonlyArray<Funding>
}

export type NewWish = Omit<Wish, "id" | "priority">

export type WishChange = Partial<Omit<Wish, "id" | "priority">> & {
  readonly clearDeadline?: boolean
  readonly clearStartsOn?: boolean
}

const refuseSecondPayoff = (wishes: ReadonlyArray<Wish>, cost: Wish["cost"], except: WishId | undefined) =>
  payoffTaken(wishes, cost, except) && cost._tag === "PaysOff"
    ? Effect.fail(new PayoffTaken({ expenseId: cost.expenseId }))
    : Effect.void

const startOf = (wish: Wish, today: Day): Day => sinceOf(wish) ?? monthStart(today)

const savedNow = (wish: Wish, savedFor: FromBudget["savedFor"], today: Day): Wish => {
  const since = startOf(wish, today)
  const amount = savedFor(wish.name, since) ?? (wish.bought === undefined ? undefined : cents(0))

  if (amount === undefined) return wish

  if (wish.saved?.amount === amount && wish.since === since) return wish

  return { ...wish, since, saved: { amount, asOf: today } }
}

const sameWishes = Schema.toEquivalence(WishSchema)

const sameWish = (wish: Wish, before: Wish | undefined): boolean => before !== undefined && sameWishes(wish, before)

const sameUnmatched = Schema.toEquivalence(Schema.Array(TaggedPurchase))

export const endedSchedules = (expenses: ReadonlyArray<Expense>, today: Day): ReadonlyArray<string> =>
  expenses.flatMap((expense) => (expense.budgetId !== undefined && isOver(expense, today) ? [expense.budgetId] : []))

export const assignedCategories = (expenses: ReadonlyArray<Expense>): ReadonlySet<string> =>
  new Set(expenses.flatMap((expense) => (expense.categoryId === undefined ? [] : [expense.categoryId])))

export const wishFundedNow = (
  saved: { readonly wishes: ReadonlyArray<Wish>; readonly expenses: ReadonlyArray<Expense> },
  kind: WishKind,
  today: Day
): Wish | undefined => currentWish(saved, kind, today)

export const assignedThisMonth = (expenses: ReadonlyArray<Expense>, today: Day): ReadonlyArray<Assigned> =>
  assignedIn(expenses, monthStart(today))

export const savingSince = (wishes: ReadonlyArray<Wish>, today: Day): Day | null =>
  wishes.map((wish) => startOf(wish, today)).toSorted()[0] ?? null

export class Plan extends Context.Service<
  Plan,
  {
    saved(userId: UserId): Effect.Effect<Saved>
    setSchedule(userId: UserId, schedule: PaySchedule): Effect.Effect<PaySchedule>
    clearSchedule(userId: UserId): Effect.Effect<void>
    setAllocation(userId: UserId, allocation: Allocation): Effect.Effect<Allocation>
    funding(userId: UserId, today: Day): Effect.Effect<ReadonlyArray<Funding>>
    syncFromBudget(userId: UserId, linked: FromBudget, today: Day): Effect.Effect<Synced>
    addIncome(userId: UserId, income: NewIncome): Effect.Effect<Income>
    changeIncome(
      userId: UserId,
      id: IncomeId,
      details: IncomeDetails,
      amount: Cents,
      from: Day
    ): Effect.Effect<Income, IncomeNotFound>
    removeIncome(userId: UserId, id: IncomeId): Effect.Effect<void, IncomeNotFound>
    countCash(userId: UserId, cash: Cash): Effect.Effect<Cash>
    addLumpSum(userId: UserId, lumpSum: Omit<LumpSum, "id">): Effect.Effect<LumpSum>
    removeLumpSum(userId: UserId, id: LumpSumId): Effect.Effect<void, LumpSumNotFound>
    addExpense(userId: UserId, expense: NewExpense): Effect.Effect<Expense>
    changeExpense(userId: UserId, id: ExpenseId, details: ExpenseDetails): Effect.Effect<Expense, ExpenseNotFound>
    changeExpenseAmount(
      userId: UserId,
      id: ExpenseId,
      amount: Cents,
      from: Day
    ): Effect.Effect<Expense, ExpenseNotFound>
    endExpense(userId: UserId, id: ExpenseId, on: Day): Effect.Effect<Expense, ExpenseNotFound>
    removeExpense(userId: UserId, id: ExpenseId): Effect.Effect<void, ExpenseNotFound>
    addWish(userId: UserId, wish: NewWish): Effect.Effect<Wish, PayoffTaken>
    changeWish(userId: UserId, id: WishId, change: WishChange): Effect.Effect<Wish, WishNotFound | PayoffTaken>
    reorderWishes(userId: UserId, order: ReadonlyArray<WishId>): Effect.Effect<ReadonlyArray<Wish>>
    closeWish(userId: UserId, id: WishId, on: Day, outcome: "bought" | "dropped"): Effect.Effect<void, WishNotFound>
    pickPurchase(userId: UserId, pick: PurchasePick): Effect.Effect<void, WishNotFound>
  }
>()("wish-farm/domains/plan/Plan") {
  static readonly layerNoDeps: Layer.Layer<Plan, never, PlanRepo | SecureRandom.SecureRandom> = Layer.effect(
    Plan,
    Effect.gen(function* () {
      const repo = yield* PlanRepo
      const context = yield* Effect.context<SecureRandom.SecureRandom>()

      const saved = Effect.fn("Plan.saved")(function* (userId: UserId) {
        return yield* repo.saved(userId)
      }, Effect.orDie)

      const expenseOf = Effect.fnUntraced(function* (userId: UserId, id: ExpenseId) {
        const found = (yield* saved(userId)).expenses.find((expense) => expense.id === id)

        if (found === undefined) return yield* new ExpenseNotFound({ expenseId: id })

        return found
      })

      const wishOf = Effect.fnUntraced(function* (userId: UserId, id: WishId) {
        const found = (yield* saved(userId)).wishes.find((wish) => wish.id === id)

        if (found === undefined) return yield* new WishNotFound({ wishId: id })

        return found
      })

      const setSchedule = Effect.fn("Plan.setSchedule")(function* (userId: UserId, schedule: PaySchedule) {
        yield* repo.setSchedule(userId, schedule)

        return schedule
      }, Effect.orDie)

      const clearSchedule = Effect.fn("Plan.clearSchedule")(function* (userId: UserId) {
        yield* repo.clearSchedule(userId)
      }, Effect.orDie)

      const funding = Effect.fn("Plan.funding")(function* (userId: UserId, today: Day) {
        const current = yield* saved(userId)

        return fundingOf(
          {
            ...current,
            schedule: Option.getOrNull(current.schedule),
            cash: Option.getOrNull(current.cash),
            allocation: Option.getOrNull(current.allocation)
          },
          today
        )
      })

      const setAllocation = Effect.fn("Plan.setAllocation")(function* (userId: UserId, allocation: Allocation) {
        yield* repo.setAllocation(userId, allocation)

        return allocation
      }, Effect.orDie)

      const syncFromBudget = Effect.fn("Plan.syncFromBudget")(
        function* (userId: UserId, linked: FromBudget, today: Day) {
          const current = yield* saved(userId)
          const incomeIds = new Set(linked.incomes.map((each) => each.budgetId))
          const expenseIds = new Set(linked.expenses.map((each) => each.budgetId))

          const incomes = yield* Effect.forEach(linked.incomes, (each) =>
            Effect.map(newId(IncomeId), (id) =>
              mergeIncome(
                current.incomes.find((known) => known.budgetId === each.budgetId),
                each,
                today,
                id
              )
            )
          )

          const expenses = yield* Effect.forEach(linked.expenses, (each) =>
            Effect.map(newId(ExpenseId), (id) =>
              mergeExpense(
                current.expenses.find((known) => known.budgetId === each.budgetId),
                each,
                today,
                id
              )
            )
          )

          const own = current.wishes.map((wish) => savedNow(wish, linked.savedFor, today))

          const matched = matchPurchases({
            lines: linked.lines,
            wishes: own.filter((wish) => wish.cost._tag === "Fixed"),
            picks: current.picks,
            categories: linked.categories,
            ownCategory: linked.ownCategory
          })

          const settled = settle({
            wishes: own,
            bought: matched.bought,
            expenses: current.expenses,
            monthsOf: linked.monthsOf,
            today
          })

          const closed = new Set(settled.closing.map((each) => each.id))
          const changedWishes = settled.wishes.filter((wish, index) => !sameWish(wish, current.wishes[index]))
          const wishes = settled.wishes.filter((wish) => !closed.has(wish.id))

          const newlyBought = settled.wishes.filter(
            (wish, index) => wish.bought !== undefined && current.wishes[index]?.bought === undefined
          )

          const goneIncomes = current.incomes.filter(
            (known) => known.budgetId !== undefined && !incomeIds.has(known.budgetId)
          )

          const goneExpenses = current.expenses.filter(
            (known) => known.budgetId !== undefined && !expenseIds.has(known.budgetId)
          )

          yield* Effect.forEach(incomes, (each) => repo.saveIncome(userId, each))
          yield* Effect.forEach(expenses, (each) => repo.saveExpense(userId, each))
          yield* Effect.forEach(changedWishes, (each) => repo.saveWish(userId, each))
          yield* Effect.forEach(settled.closing, (each) => repo.closeWish(userId, each.id, each.on, "bought"))

          if (!sameUnmatched(matched.unmatched, current.unmatched)) yield* repo.noteUnmatched(userId, matched.unmatched)
          yield* Effect.forEach(goneIncomes, (each) => repo.removeIncome(userId, each.id))
          yield* Effect.forEach(goneExpenses, (each) => repo.removeExpense(userId, each.id))
          const floor = Option.match(current.cash, { onNone: () => cents(0), onSome: (cash) => cash.floor })
          const cash = { cash: linked.cash, floor, countedOn: today, held: linked.held }
          yield* repo.countCash(userId, cash)

          return {
            bought: newlyBought.map((wish) => wish.name),
            unmatched: matched.unmatched.length,
            incomes: incomes.length,
            expenses: expenses.length,
            removed: goneIncomes.length + goneExpenses.length,
            funding: fundingOf(
              {
                ...current,
                wishes,
                schedule: Option.getOrNull(current.schedule),
                allocation: Option.getOrNull(current.allocation),
                cash,
                incomes: [...current.incomes.filter((known) => known.budgetId === undefined), ...incomes],
                expenses: [...current.expenses.filter((known) => known.budgetId === undefined), ...expenses]
              },
              today
            )
          }
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const addIncome = Effect.fn("Plan.addIncome")(
        function* (userId: UserId, fields: NewIncome) {
          const income: Income = { id: yield* newId(IncomeId), ...fields }
          yield* repo.saveIncome(userId, income)

          return income
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const incomeOf = Effect.fnUntraced(function* (userId: UserId, id: IncomeId) {
        const found = (yield* saved(userId)).incomes.find((income) => income.id === id)

        if (found === undefined) return yield* new IncomeNotFound({ incomeId: id })

        return found
      })

      const changeIncome = Effect.fn("Plan.changeIncome")(function* (
        userId: UserId,
        id: IncomeId,
        details: IncomeDetails,
        amount: Cents,
        from: Day
      ) {
        const income = yield* incomeOf(userId, id)
        const earlier = income.amounts.filter((each) => each.from < from)

        const changed: Income = {
          id: income.id,
          startsOn: income.startsOn,
          amounts: Arr.append(earlier, { from, amount }),
          ...(income.nextPay === undefined ? {} : { nextPay: income.nextPay }),
          ...details
        }

        yield* repo.saveIncome(userId, changed).pipe(Effect.orDie)

        return changed
      })

      const removeIncome = Effect.fn("Plan.removeIncome")(function* (userId: UserId, id: IncomeId) {
        const removed = yield* repo.removeIncome(userId, id).pipe(Effect.orDie)

        if (!removed) return yield* new IncomeNotFound({ incomeId: id })
      })

      const countCash = Effect.fn("Plan.countCash")(function* (userId: UserId, cash: Cash) {
        yield* repo.countCash(userId, cash)

        return cash
      }, Effect.orDie)

      const addLumpSum = Effect.fn("Plan.addLumpSum")(
        function* (userId: UserId, fields: Omit<LumpSum, "id">) {
          const lumpSum: LumpSum = { id: yield* newId(LumpSumId), ...fields }
          yield* repo.addLumpSum(userId, lumpSum)

          return lumpSum
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const removeLumpSum = Effect.fn("Plan.removeLumpSum")(function* (userId: UserId, id: LumpSumId) {
        const removed = yield* repo.removeLumpSum(userId, id).pipe(Effect.orDie)

        if (!removed) return yield* new LumpSumNotFound({ lumpSumId: id })
      })

      const addExpense = Effect.fn("Plan.addExpense")(
        function* (userId: UserId, fields: NewExpense) {
          const expense: Expense = { id: yield* newId(ExpenseId), ...fields }
          yield* repo.saveExpense(userId, expense)

          return expense
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const replaceExpense = Effect.fnUntraced(function* (userId: UserId, expense: Expense) {
        yield* repo.saveExpense(userId, expense).pipe(Effect.orDie)

        return expense
      })

      const changeExpense = Effect.fn("Plan.changeExpense")(function* (
        userId: UserId,
        id: ExpenseId,
        details: ExpenseDetails
      ) {
        const expense = yield* expenseOf(userId, id)

        return yield* replaceExpense(userId, {
          id: expense.id,
          amounts: expense.amounts,
          startsOn: expense.startsOn,
          ...details
        })
      })

      const changeExpenseAmount = Effect.fn("Plan.changeExpenseAmount")(function* (
        userId: UserId,
        id: ExpenseId,
        amount: Cents,
        from: Day
      ) {
        const expense = yield* expenseOf(userId, id)
        const earlier = expense.amounts.filter((each) => each.from < from)

        return yield* replaceExpense(userId, { ...expense, amounts: Arr.append(earlier, { from, amount }) })
      })

      const endExpense = Effect.fn("Plan.endExpense")(function* (userId: UserId, id: ExpenseId, on: Day) {
        const expense = yield* expenseOf(userId, id)

        return yield* replaceExpense(userId, { ...expense, endsOn: on })
      })

      const removeExpense = Effect.fn("Plan.removeExpense")(function* (userId: UserId, id: ExpenseId) {
        const removed = yield* repo.removeExpense(userId, id).pipe(Effect.orDie)

        if (!removed) return yield* new ExpenseNotFound({ expenseId: id })
      })

      const addWish = Effect.fn("Plan.addWish")(function* (userId: UserId, fields: NewWish) {
        const wishes = (yield* saved(userId)).wishes
        yield* refuseSecondPayoff(wishes, fields.cost, undefined)
        const last = Math.max(0, ...wishes.map((wish) => wish.priority))
        const wish: Wish = { id: yield* newId(WishId), priority: Priority.make(last + 1), ...fields }
        yield* repo.saveWish(userId, wish).pipe(Effect.orDie)

        return wish
      }, Effect.provideContext(context))

      const changeWish = Effect.fn("Plan.changeWish")(function* (userId: UserId, id: WishId, change: WishChange) {
        const { clearDeadline, clearStartsOn, ...fields } = change
        const merged = { ...(yield* wishOf(userId, id)), ...fields }
        const dated = clearDeadline === true ? Struct.omit(merged, ["deadline"]) : merged
        const wish = clearStartsOn === true ? Struct.omit(dated, ["startsOn"]) : dated
        yield* refuseSecondPayoff((yield* saved(userId)).wishes, wish.cost, wish.id)
        yield* repo.saveWish(userId, wish).pipe(Effect.orDie)

        return wish
      })

      const reorderWishes = Effect.fn("Plan.reorderWishes")(function* (userId: UserId, order: ReadonlyArray<WishId>) {
        const wishes = (yield* saved(userId)).wishes.toSorted((a, b) => a.priority - b.priority)
        const named = order.flatMap((id) => wishes.filter((wish) => wish.id === id))
        const rest = wishes.filter((wish) => !order.includes(wish.id))
        const ordered = [...named, ...rest].map((wish, index) => ({ ...wish, priority: Priority.make(index + 1) }))
        yield* Effect.forEach(ordered, (wish) => repo.saveWish(userId, wish), { discard: true }).pipe(Effect.orDie)

        return ordered
      })

      const closeWish = Effect.fn("Plan.closeWish")(function* (
        userId: UserId,
        id: WishId,
        on: Day,
        outcome: "bought" | "dropped"
      ) {
        const closed = yield* repo.closeWish(userId, id, on, outcome).pipe(Effect.orDie)

        if (!closed) return yield* new WishNotFound({ wishId: id })
      })

      const pickPurchase = Effect.fn("Plan.pickPurchase")(function* (userId: UserId, pick: PurchasePick) {
        yield* wishOf(userId, pick.wishId)
        yield* repo.pickPurchase(userId, pick).pipe(Effect.orDie)
      })

      return Plan.of({
        saved,
        setSchedule,
        clearSchedule,
        setAllocation,
        funding,
        syncFromBudget,
        addIncome,
        changeIncome,
        removeIncome,
        countCash,
        addLumpSum,
        removeLumpSum,
        addExpense,
        changeExpense,
        changeExpenseAmount,
        endExpense,
        removeExpense,
        addWish,
        changeWish,
        reorderWishes,
        closeWish,
        pickPurchase
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(PlanRepo.layer))
}
