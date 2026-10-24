import { Array as Arr, Context, Effect, Layer } from "effect"
import type { Crypto } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { ExpenseId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import type { Cents } from "../../kernel/Money.ts"
import type { Cash } from "./Events.ts"
import { ExpenseNotFound } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import { LumpSumNotFound } from "./Income.ts"
import type { LumpSum, PaySchedule } from "./Income.ts"
import { PlanRepo } from "./PlanRepo.ts"
import type { Saved } from "./PlanRepo.ts"
import { Priority, WishNotFound } from "./Wish.ts"
import type { Wish } from "./Wish.ts"

export type NewExpense = Omit<Expense, "id">

export type ExpenseDetails = Omit<Expense, "id" | "amounts" | "startsOn">

export type NewWish = Omit<Wish, "id" | "priority">

export type WishChange = Partial<Omit<Wish, "id" | "priority">>

export class Plan extends Context.Service<
  Plan,
  {
    saved(userId: UserId): Effect.Effect<Saved>
    setSchedule(userId: UserId, schedule: PaySchedule): Effect.Effect<PaySchedule>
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
    addWish(userId: UserId, wish: NewWish): Effect.Effect<Wish>
    changeWish(userId: UserId, id: WishId, change: WishChange): Effect.Effect<Wish, WishNotFound>
    reorderWishes(userId: UserId, order: ReadonlyArray<WishId>): Effect.Effect<ReadonlyArray<Wish>>
    closeWish(userId: UserId, id: WishId, on: Day, outcome: "bought" | "dropped"): Effect.Effect<void, WishNotFound>
  }
>()("wish-farm/domains/plan/Plan") {
  static readonly layerNoDeps: Layer.Layer<Plan, never, PlanRepo | Crypto.Crypto> = Layer.effect(
    Plan,
    Effect.gen(function* () {
      const repo = yield* PlanRepo
      const context = yield* Effect.context<Crypto.Crypto>()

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

      const addWish = Effect.fn("Plan.addWish")(
        function* (userId: UserId, fields: NewWish) {
          const wishes = (yield* saved(userId)).wishes
          const last = Math.max(0, ...wishes.map((wish) => wish.priority))
          const wish: Wish = { id: yield* newId(WishId), priority: Priority.make(last + 1), ...fields }
          yield* repo.saveWish(userId, wish)

          return wish
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const changeWish = Effect.fn("Plan.changeWish")(function* (userId: UserId, id: WishId, change: WishChange) {
        const wish = { ...(yield* wishOf(userId, id)), ...change }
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

      return Plan.of({
        saved,
        setSchedule,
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
        closeWish
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(PlanRepo.layer))
}
