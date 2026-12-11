import { Array, Context, DateTime, Effect, Layer, Option, Ref } from "effect"
import type { SecureRandom } from "effect/crypto"
import { StoreAccess } from "@sth-life/framework/StoreAccess.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import type { StoreId } from "@sth-life/kernel/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { BudgetId, UserId } from "../../kernel/Ids.ts"
import { BudgetsRepo } from "./BudgetsRepo.ts"
import { BudgetNotFound, firstBudget, storeOfBudget } from "./List.ts"

export const ChosenBudget = Context.Reference<Option.Option<BudgetId>>("budget/domains/budgets/ChosenBudget", {
  defaultValue: () => Option.none()
})

export const accessOf = (budgets: Budgets["Service"]) => ({
  owns: (userId: UserId, storeId: StoreId) =>
    Effect.map(budgets.list(userId), (owned) => owned.includes(BudgetId.make(storeId)))
})

export class Budgets extends Context.Service<
  Budgets,
  {
    list(userId: UserId): Effect.Effect<Array.NonEmptyReadonlyArray<BudgetId>>
    opened(userId: UserId): Effect.Effect<BudgetId>
    current(userId: UserId): Effect.Effect<BudgetId>
    open(userId: UserId, budgetId: BudgetId): Effect.Effect<void, BudgetNotFound>
    add(userId: UserId): Effect.Effect<BudgetId>
    remove(userId: UserId, budgetId: BudgetId): Effect.Effect<BudgetId, BudgetNotFound>
    ownerOf(budgetId: BudgetId): Effect.Effect<UserId>
  }
>()("budget/domains/budgets/Budgets") {
  static readonly layerNoDeps: Layer.Layer<Budgets, never, BudgetsRepo | SecureRandom.SecureRandom> = Layer.effect(
    Budgets,
    Effect.gen(function* () {
      const repo = yield* BudgetsRepo
      const context = yield* Effect.context<SecureRandom.SecureRandom>()
      const at = Effect.map(DateTime.now, DateTime.formatIso)
      const everyOpen = yield* repo.everyOpen.pipe(Effect.orDie)
      const openNow = yield* Ref.make(everyOpen)

      const current = (userId: UserId) =>
        Effect.map(Ref.get(openNow), (open) => open.get(userId) ?? firstBudget(userId))

      const opening = Effect.fnUntraced(function* (userId: UserId, budgetId: BudgetId) {
        yield* repo.open(userId, budgetId)
        yield* Ref.update(openNow, (open) => new Map([...open, [userId, budgetId]]))
      })

      const recordFirst = Effect.fnUntraced(function* (userId: UserId) {
        if (yield* repo.recorded(userId)) return
        const createdAt = yield* at
        yield* repo.insert(userId, firstBudget(userId), createdAt)
      })

      const list = Effect.fn("Budgets.list")(function* (userId: UserId) {
        const live = yield* repo.live(userId)

        return Array.isReadonlyArrayNonEmpty(live) ? live : Array.of(firstBudget(userId))
      }, Effect.orDie)

      const opened = Effect.fn("Budgets.opened")(function* (userId: UserId) {
        const budgets = yield* list(userId)
        const chosen = (yield* repo.opened(userId)).pipe(Option.filter((id) => budgets.includes(id)))

        return Option.getOrElse(chosen, () => Array.headNonEmpty(budgets))
      }, Effect.orDie)

      const owned = Effect.fnUntraced(function* (userId: UserId, budgetId: BudgetId) {
        if (!(yield* list(userId)).includes(budgetId)) return yield* new BudgetNotFound({ budgetId })
      })

      const open = Effect.fn("Budgets.open")(function* (userId: UserId, budgetId: BudgetId) {
        yield* owned(userId, budgetId)
        yield* opening(userId, budgetId).pipe(Effect.orDie)
      })

      const add = Effect.fn("Budgets.add")(
        function* (userId: UserId) {
          yield* recordFirst(userId)
          const budgetId = yield* newId(BudgetId)
          const createdAt = yield* at
          yield* repo.insert(userId, budgetId, createdAt)
          yield* opening(userId, budgetId)

          return budgetId
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const remove = Effect.fn("Budgets.remove")(function* (userId: UserId, budgetId: BudgetId) {
        yield* owned(userId, budgetId)
        yield* recordFirst(userId).pipe(Effect.orDie)
        const removedAt = yield* at
        yield* repo.remove(userId, budgetId, removedAt).pipe(Effect.orDie)
        const left = yield* repo.live(userId).pipe(Effect.orDie)

        if (left.length === 0) return yield* add(userId)
        const next = yield* opened(userId)
        yield* opening(userId, next).pipe(Effect.orDie)

        return next
      })

      const ownerOf = Effect.fn("Budgets.ownerOf")(function* (budgetId: BudgetId) {
        const owner = yield* repo.ownerOf(budgetId)

        return Option.getOrElse(owner, () => UserId.make(budgetId))
      }, Effect.orDie)

      return Budgets.of({ list, opened, current, open, add, remove, ownerOf })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(BudgetsRepo.layer))

  static readonly stores: Layer.Layer<Stores, never, Stores | Budgets> = Layer.effect(
    Stores,
    Effect.gen(function* () {
      const stores = yield* Stores
      const budgets = yield* Budgets

      const budgetFor = (storeId: StoreId): Effect.Effect<BudgetId> =>
        Effect.flatMap(ChosenBudget, (chosen) =>
          Option.match(chosen, {
            onSome: Effect.succeed,
            onNone: () => budgets.current(UserId.make(storeId))
          })
        )

      return Stores.of({
        forStore: (storeId) =>
          Effect.flatMap(budgetFor(storeId), (budgetId) => stores.forStore(storeOfBudget(budgetId)))
      })
    })
  )

  static readonly access = Layer.effect(
    StoreAccess,
    Effect.gen(function* () {
      const budgets = yield* Budgets

      return accessOf(budgets)
    })
  )

  static readonly routing = <A, E, R>(domains: Layer.Layer<A, E, R>) =>
    Layer.mergeAll(domains, Budgets.access).pipe(Layer.provide(Budgets.stores), Layer.provideMerge(Budgets.layer))
}
