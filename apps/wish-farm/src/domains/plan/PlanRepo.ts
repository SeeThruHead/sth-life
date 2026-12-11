import { Context, Effect, Layer, Option, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import type { ExpenseId, IncomeId, LumpSumId, UserId, WishId } from "../../kernel/Ids.ts"
import { Cash, events } from "./Events.ts"
import { Expense } from "./Expense.ts"
import { Income, LumpSum, PaySchedule } from "./Income.ts"
import { Wish } from "./Wish.ts"
import { Allocation } from "./Allocation.ts"
import { PurchasePick, TaggedPurchase } from "./Purchase.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export class PlanRepoError extends Schema.TaggedError<PlanRepoError, { readonly brand: unique symbol }>()(
  "PlanRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError) => new PlanRepoError({ cause }))

export type Saved = {
  readonly schedule: Option.Option<PaySchedule>
  readonly cash: Option.Option<Cash>
  readonly lumpSums: ReadonlyArray<LumpSum>
  readonly incomes: ReadonlyArray<Income>
  readonly expenses: ReadonlyArray<Expense>
  readonly wishes: ReadonlyArray<Wish>
  readonly allocation: Option.Option<Allocation>
  readonly picks: ReadonlyArray<PurchasePick>
  readonly unmatched: ReadonlyArray<TaggedPurchase>
}

const Setting = <S extends Schema.Top>(schema: S) =>
  Schema.Array(Schema.Struct({ data: Schema.fromJsonString(schema) }))

const Rows = <S extends Schema.Top>(schema: S) => Schema.Array(Schema.Struct({ data: Schema.fromJsonString(schema) }))

const Found = Schema.Array(Schema.Struct({ id: Schema.String }))

const committed = (userId: UserId, ...changes: ReadonlyArray<Event>) =>
  Effect.flatMap(storeOf(ownStore(userId)), (store) => commit(store, ...changes))

const first = <A>(rows: ReadonlyArray<{ readonly data: A }>): Option.Option<A> =>
  Option.map(Option.fromNullishOr(rows[0]), (row) => row.data)

export class PlanRepo extends Context.Service<
  PlanRepo,
  {
    saved(userId: UserId): Effect.Effect<Saved, PlanRepoError>
    setSchedule(userId: UserId, schedule: PaySchedule): Effect.Effect<void, PlanRepoError>
    clearSchedule(userId: UserId): Effect.Effect<void, PlanRepoError>
    setAllocation(userId: UserId, allocation: Allocation): Effect.Effect<void, PlanRepoError>
    saveIncome(userId: UserId, income: Income): Effect.Effect<void, PlanRepoError>
    removeIncome(userId: UserId, id: IncomeId): Effect.Effect<boolean, PlanRepoError>
    countCash(userId: UserId, cash: Cash): Effect.Effect<void, PlanRepoError>
    addLumpSum(userId: UserId, lumpSum: LumpSum): Effect.Effect<void, PlanRepoError>
    removeLumpSum(userId: UserId, id: LumpSumId): Effect.Effect<boolean, PlanRepoError>
    saveExpense(userId: UserId, expense: Expense): Effect.Effect<void, PlanRepoError>
    removeExpense(userId: UserId, id: ExpenseId): Effect.Effect<boolean, PlanRepoError>
    saveWish(userId: UserId, wish: Wish): Effect.Effect<void, PlanRepoError>
    closeWish(userId: UserId, id: WishId, on: Day, outcome: "bought" | "dropped"): Effect.Effect<boolean, PlanRepoError>
    pickPurchase(userId: UserId, pick: PurchasePick): Effect.Effect<void, PlanRepoError>
    noteUnmatched(userId: UserId, unmatched: ReadonlyArray<TaggedPurchase>): Effect.Effect<void, PlanRepoError>
  }
>()("wish-farm/domains/plan/PlanRepo") {
  static readonly layer: Layer.Layer<PlanRepo, never, Stores> = Layer.effect(
    PlanRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const exists = Effect.fnUntraced(function* (userId: UserId, table: string, id: string) {
        const store = yield* storeOf(ownStore(userId))

        return (
          (yield* read(store, `SELECT id FROM ${table} WHERE id = $id AND closed_on IS NULL`, { id }, Found)).length > 0
        )
      })

      const saved = Effect.fn("PlanRepo.saved")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const setting = <S extends Schema.Top>(key: string, schema: S) =>
            read(store, "SELECT data FROM plan_settings WHERE key = $key", { key }, Setting(schema))

          const open = <S extends Schema.Top>(table: string, schema: S) =>
            read(store, `SELECT data FROM ${table} WHERE closed_on IS NULL ORDER BY rowid`, {}, Rows(schema))

          const schedule = yield* setting("schedule", PaySchedule)
          const cash = yield* setting("cash", Cash)
          const lumpSums = yield* open("plan_lump_sums", LumpSum)
          const incomes = yield* open("plan_incomes", Income)
          const expenses = yield* open("plan_expenses", Expense)
          const wishes = yield* open("plan_wishes", Wish)
          const allocation = yield* setting("allocation", Allocation)

          const picks = yield* read(
            store,
            "SELECT data FROM plan_settings WHERE key LIKE 'pick:%' ORDER BY key",
            {},
            Setting(PurchasePick)
          )

          const unmatched = yield* setting("unmatched", Schema.Array(TaggedPurchase))

          return {
            schedule: first(schedule),
            cash: first(cash),
            lumpSums: lumpSums.map((row) => row.data),
            incomes: incomes.map((row) => row.data),
            expenses: expenses.map((row) => row.data),
            wishes: wishes.map((row) => row.data).toSorted((a, b) => a.priority - b.priority),
            allocation: first(allocation),
            picks: picks.map((row) => row.data),
            unmatched: Option.getOrElse(first(unmatched), () => [])
          }
        },
        repoError,
        Effect.provideContext(context)
      )

      const setSchedule = Effect.fn("PlanRepo.setSchedule")(
        function* (userId: UserId, schedule: PaySchedule) {
          yield* committed(userId, events.payScheduleSet({ schedule }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const clearSchedule = Effect.fn("PlanRepo.clearSchedule")(
        function* (userId: UserId) {
          yield* committed(userId, events.payScheduleCleared({}))
        },
        repoError,
        Effect.provideContext(context)
      )

      const setAllocation = Effect.fn("PlanRepo.setAllocation")(
        function* (userId: UserId, allocation: Allocation) {
          yield* committed(userId, events.allocationSet({ allocation }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const saveIncome = Effect.fn("PlanRepo.saveIncome")(
        function* (userId: UserId, income: Income) {
          yield* committed(userId, events.incomeSaved({ income }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const removeIncome = Effect.fn("PlanRepo.removeIncome")(
        function* (userId: UserId, id: IncomeId) {
          if (!(yield* exists(userId, "plan_incomes", id))) return false
          yield* committed(userId, events.incomeRemoved({ id }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const countCash = Effect.fn("PlanRepo.countCash")(
        function* (userId: UserId, cash: Cash) {
          yield* committed(userId, events.cashCounted(cash))
        },
        repoError,
        Effect.provideContext(context)
      )

      const addLumpSum = Effect.fn("PlanRepo.addLumpSum")(
        function* (userId: UserId, lumpSum: LumpSum) {
          yield* committed(userId, events.lumpSumAdded({ lumpSum }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const removeLumpSum = Effect.fn("PlanRepo.removeLumpSum")(
        function* (userId: UserId, id: LumpSumId) {
          if (!(yield* exists(userId, "plan_lump_sums", id))) return false
          yield* committed(userId, events.lumpSumRemoved({ id }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const saveExpense = Effect.fn("PlanRepo.saveExpense")(
        function* (userId: UserId, expense: Expense) {
          yield* committed(userId, events.expenseSaved({ expense }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const removeExpense = Effect.fn("PlanRepo.removeExpense")(
        function* (userId: UserId, id: ExpenseId) {
          if (!(yield* exists(userId, "plan_expenses", id))) return false
          yield* committed(userId, events.expenseRemoved({ id }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const saveWish = Effect.fn("PlanRepo.saveWish")(
        function* (userId: UserId, wish: Wish) {
          yield* committed(userId, events.wishSaved({ wish }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const closeWish = Effect.fn("PlanRepo.closeWish")(
        function* (userId: UserId, id: WishId, on: Day, outcome: "bought" | "dropped") {
          if (!(yield* exists(userId, "plan_wishes", id))) return false
          yield* committed(userId, events.wishClosed({ id, on, outcome }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const pickPurchase = Effect.fn("PlanRepo.pickPurchase")(
        function* (userId: UserId, pick: PurchasePick) {
          yield* committed(userId, events.purchasePicked(pick))
        },
        repoError,
        Effect.provideContext(context)
      )

      const noteUnmatched = Effect.fn("PlanRepo.noteUnmatched")(
        function* (userId: UserId, unmatched: ReadonlyArray<TaggedPurchase>) {
          yield* committed(userId, events.taggedPurchasesSeen({ unmatched }))
        },
        repoError,
        Effect.provideContext(context)
      )

      return PlanRepo.of({
        saved,
        setSchedule,
        clearSchedule,
        setAllocation,
        saveIncome,
        removeIncome,
        countCash,
        addLumpSum,
        removeLumpSum,
        saveExpense,
        removeExpense,
        saveWish,
        closeWish,
        pickPurchase,
        noteUnmatched
      })
    })
  )
}
